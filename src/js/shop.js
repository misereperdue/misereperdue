function nativeShare(t, e, n) {
  navigator.share
    ? navigator.share({ title: t, text: e, url: n }).catch(function () {})
    : navigator.clipboard && navigator.clipboard.writeText(n).catch(function () {});
}
function shareProduct(t) {
  // Canonical public product page (/p/<handle>), not the in-app hash route.
  var e = t.handle
    ? "https://misereperdue.com/p/" + encodeURIComponent(t.handle)
    : "https://misereperdue.com/shop";
  nativeShare(t.name, t.name + " by MISERY", e);
}
var MPShop = (function () {
  "use strict";
  var __mpShopFromList = !1;
  var t = null,
    e = null;
  // Lazy 3D: the viewer script (and three.js inside it) loads only when a
  // product with a 3D stage is opened. Returns a cleanup fn like mount().
  function lazy3d(name, src, el) {
    var dead = !1, inner = null;
    function go() {
      if (!dead && window[name]) inner = window[name].mount(el);
    }
    if (window[name]) go();
    else {
      var s = document.querySelector('script[data-lazy3d="' + name + '"]');
      if (!s) {
        s = document.createElement("script");
        s.src = src;
        s.async = !0;
        s.setAttribute("data-lazy3d", name);
        s.addEventListener("error", function () {
          s.remove();
        });
        document.head.appendChild(s);
      }
      s.addEventListener("load", go);
    }
    return function () {
      dead = !0;
      inner && (inner(), (inner = null));
    };
  }
  function n(t) {
    return !!t && ("membership" === t.handle || /membership/i.test(t.name || ""));
  }
  // Stars (per dc): the "Stars" product (handle stars, variant SKUs
  // STARS-<n>), or an older "<n> Stars" product. Credited to the signed-in
  // account by the Worker's orders/paid webhook via a checkout link.
  function starsPack(t) {
    if (!t) return !1;
    var nm = String(t.name || "").trim();
    return "stars" === t.handle || /^stars$/i.test(nm) || /^\d+\s+stars?$/i.test(nm) ||
      (t.variantList || []).some(function (v) { return /^STARS-\d+$/i.test(v.sku || ""); });
  }
  function cad(v) {
    return "CA$" + (Number(v) || 0).toFixed(2).replace(/\.00$/, "");
  }
  function mpTok() {
    try { return localStorage.getItem("chat_token"); } catch (e) { return null; }
  }
  function a(t) {
    return (
      !!t &&
      ("misery-v_v-sleeping-mask" === t.handle || "gid://shopify/Product/8161016414310" === t.id)
    );
  }
  function shopRank(t) { return a(t) ? 1 : n(t) ? 2 : starsPack(t) ? 3 : 4; }
  var o = ["img/mask-front-light.jpg?v=8", "img/mask-back-light.jpg?v=4"],
    i = "img/vip-card-light.jpg?v=8",
    STARS_PACK_IMGS = [100, 500, 1000, 1100, 2400, 2500, 6500],
    STARS_VARIANT_IMGS = [500, 1100, 2400, 6500];
  // Stars art: hero coin, or the stack for a pack size, in the current theme (falls back to the hero).
  // AVIF; js/theme.js swaps in the .jpg twin if the browser can't decode it.
  // variant: the cart's photo, matching the variant images (no amount, stack centred).
  function starsImg(size, variant) {
    var n = parseInt(String(size == null ? "" : size).replace(/[^\d]/g, ""), 10);
    if (variant && STARS_VARIANT_IMGS.indexOf(n) > -1) return "img/stars-variant-" + n + "-" + (r() ? "light" : "dark") + ".avif?v=2";
    return "img/stars-" + (STARS_PACK_IMGS.indexOf(n) > -1 ? n + "-" : "") + (r() ? "light" : "dark") + ".avif?v=11";
  }
  function r() {
    var t = document.documentElement.getAttribute("data-theme");
    return t
      ? "light" === t
      : !(!window.matchMedia || !matchMedia("(prefers-color-scheme: light)").matches);
  }
  function c(t) {
    return a(t) && r() ? o : n(t) && r() ? [i] : starsPack(t) ? [starsImg()] : (t.images || []).filter(Boolean);
  }
  function s(t) {
    return a(t) && r() ? o[0] : n(t) && r() ? i : starsPack(t) ? starsImg() : t.image;
  }
  function l(t) {
    return String(null == t ? "" : t).replace(/[&<>"']/g, function (t) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[t];
    });
  }
  function u(t, e) {
    var n = (function (t) {
        var e = String(t || "").toLowerCase();
        return -1 !== e.indexOf("jersey")
          ? "👕"
          : -1 !== e.indexOf("mask") || -1 !== e.indexOf("sleeping")
            ? "🥽"
            : -1 !== e.indexOf("membership") || -1 !== e.indexOf("vip")
              ? "⭐"
              : null;
      })(t),
      a = "img-ph" + (n ? " emoji-tile" : ""),
      o =
        n ||
        l(
          (function (t) {
            return (
              String(t || "")
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map(function (t) {
                  return t[0];
                })
                .join("") || "M"
            ).toUpperCase();
          })(t),
        );
    return (
      '<div class="' +
      a +
      '" aria-hidden="true"' +
      (e ? ' style="' + e + '"' : "") +
      "><span>" +
      o +
      "</span></div>"
    );
  }
  function d(t, e) {
    return t;
  }
  function p(t, e) {
    var n = s(t);
    return n
      ? '<img src="' +
          l(d(n, 800)) +
          '" alt="' +
          l(t.name) +
          '" decoding="async" draggable="false"' +
          (e ? "" : ' loading="lazy"') +
          ">"
      : u(t.name);
  }
  // Cart line art (per dc): the chosen variant's photo (the Stars stack for the pack size, else the
  // variant image), falling back to the product photo. Mask/VIP keep their themed art.
  function lineArt(prod, line) {
    var sz = line.size && "one" !== line.size ? line.size : null,
      v = prod && sz ? (starsPack(prod) ? starsImg(sz, !0) : !a(prod) && !n(prod) && prod.imageBySize ? prod.imageBySize[sz] : null) : null;
    return v
      ? '<img src="' + l(d(v, 800)) + '" alt="' + l(line.name) + '" decoding="async" draggable="false">'
      : p(prod || line, !0);
  }
  var f = "";
  function v() {
    try {
      var t = localStorage.getItem("mp_products_cache_v4");
      if (t) {
        var e = JSON.parse(t);
        if (e && e.length) return e;
      }
    } catch (t) {}
    return null;
  }
  // Old bags can hold VIP/Stars (now bought from their own pages) or items not on sale.
  function pruneCart() {
    try {
      var cart = MP.readCart(), keep = cart.filter(function (line) {
        var pr = MP.PRODUCTS[line.id];
        return pr && (pr.preorder || (pr.available !== !1 && !pr.comingSoon)) && !n(pr) && !starsPack(pr);
      });
      if (keep.length !== cart.length) {
        MP.writeCart(keep);
        window.MPNav && MPNav.refreshPostBtn && MPNav.refreshPostBtn();
      }
    } catch (e) {}
  }
  function h(t) {
    return MPCatalog.fetchProducts()
      .then(function (e) {
        if (e && e.length) {
          e.forEach(function (t) {
            MP.PRODUCTS[t.id] = t;
          });
          try {
            localStorage.setItem("mp_products_cache_v4", JSON.stringify(e));
          } catch (t) {}
          pruneCart();
          return e;
        }
        if (!t) return h(!0);
        var n = v();
        return n
          ? (n.forEach(function (t) {
              MP.PRODUCTS[t.id] = t;
            }),
            (f = "showing cached products"),
            n)
          : [];
      })
      .catch(function (e) {
        if (!t) return h(!0);
        var n = v();
        return n
          ? (n.forEach(function (t) {
              MP.PRODUCTS[t.id] = t;
            }),
            (f = "store unreachable, showing cached"),
            n)
          : ((f = "store unreachable (" + (e && e.message ? e.message : "network") + ")"), []);
      });
  }
  function m() {
    return window.MPCatalog && MPCatalog.configured()
      ? ((f = ""), h(!1))
      : ((f = window.MPCatalog ? "store not configured" : "store module failed to load"),
        Promise.resolve([]));
  }
  /* VIP and Stars belong to Misery Globe: a small spinning globe + "Globe" over the title (per dc, Dec 3) */
  var GLOBE_EYEBROW = (function () {
    /* Meridians sweep left to right like a turning globe: each is an ellipse half whose equator offset
       goes 9*sin(t) for t -90..90 deg; four of them a quarter-turn apart. At +-9 a meridian lies on the
       rim, so the wrap back is invisible. SMIL so it runs in Safari too. */
    function mer(dx) {
      var c = (12 + 0.552 * dx).toFixed(2), e = (12 + dx).toFixed(2);
      return "M12 3C" + c + " 3 " + e + " 7.03 " + e + " 12S" + c + " 21 12 21";
    }
    var N = 16, vals = [];
    for (var i = 0; i <= N; i++) vals.push(mer(9 * Math.sin(-Math.PI / 2 + Math.PI * i / N)));
    var v = vals.join(";"), m = "";
    for (var k = 0; k < 4; k++) m += '<path d="' + vals[0] + '"><animate attributeName="d" dur="4s" begin="' + (-k) + 's" repeatCount="indefinite" values="' + v + '"/></path>';
    return '<span class="pm-globe" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><g class="pm-globe-m">' + m + '</g><path class="pm-globe-s" d="' + mer(-4.5) + 'M12 3' + mer(4.5).slice(5) + '"/></svg>Globe</span>';
  })();
  function g(t) {
    return (
      '<div role="button" tabindex="0" class="product-card' +
      (n(t) ? " is-vip" : a(t) ? " is-mask" : starsPack(t) ? " is-stars" : "") +
      '" data-product="' +
      l(t.id) +
      '"><div class="tile-wrap' +
      (n(t) ? " is-vip" : a(t) ? " is-mask" : starsPack(t) ? " is-stars" : "") +
      '">' +
      p(t) +
      '</div><div class="product-meta">' +
      (n(t) || starsPack(t) ? GLOBE_EYEBROW : "") +
      '<strong>' +
      l(t.name) +
      '</strong><span class="meta">' +
      l(
        (function (t) {
          if (t.priceBySize) {
            var e = Object.keys(t.priceBySize)
              .map(function (e) {
                return t.priceBySize[e];
              })
              .filter(function (t, e, n) {
                return null != t && n.indexOf(t) === e;
              })
              .sort(function (t, e) {
                return t - e;
              });
            if (e.length > 1) return "Starting from $" + e[0];
          }
          if (n(t)) return cad(4.99) + " every 30 days";
          return t.priceLabel || (null != t.price ? MP.money(t.price) : "Coming soon");
        })(t),
      ) +
      "</span></div>" +
      (!t.preorder && !1 === t.available ? '<span class="tag">' + gridSoonLabel() + "</span>" : "") +
      "</div>"
    );
  }

  /* Drop countdown (per dc): one small etched line under the Get the App row (or the Globe tile when that row is hidden)
   * counting to 2027-09-11 00:00 Toronto time: days, hours, minutes and
   * seconds, each in its own small debossed box. Each
   * digit that changes rolls in from above (~300ms); unchanged digits stay
   * still. One setInterval; it stops itself when the line leaves the DOM
   * (grid re-rendered) and removes the line once the time has passed. CSS
   * swaps instantly under prefers-reduced-motion. */
  var CD_END = Date.parse("2027-09-11T00:00:00-04:00");
  // Per dc: products not on sale yet read "In N days" until the drop (same day math as the checkout gate).
  function soonLabel() {
    var ms = CD_END - Date.now();
    if (!(ms > 0)) return "Coming soon";
    var d = Math.floor(ms / 864e5);
    return d >= 1 ? "In " + d + (1 === d ? " day" : " days") : "At midnight";
  }
  // Shop grid preview only: shorter last-day copy ("2h 14m") so the compact pill stays one line.
  function gridSoonLabel() {
    var ms = CD_END - Date.now();
    if (!(ms > 0)) return "Coming soon";
    var d = Math.floor(ms / 864e5);
    if (d >= 1) return "In " + d + (1 === d ? " day" : " days");
    var h = Math.floor(ms / 36e5);
    var m = Math.floor((ms % 36e5) / 6e4);
    if (h >= 1) return h + "h " + m + "m";
    if (m >= 1) return m + "m";
    return "<1m";
  }
  var gridSoonTimer = null;
  function mountGridSoonPills(root) {
    if (gridSoonTimer) (clearTimeout(gridSoonTimer), (gridSoonTimer = null));
    var pills = root ? root.querySelectorAll(".product-card[data-product] .tag:not(.tag-pre)") : [];
    if (!pills.length) return;
    var label = gridSoonLabel();
    pills.forEach(function (el) {
      el.textContent = label;
    });
    var ms = CD_END - Date.now();
    if (!(ms > 0)) return;
    var d = Math.floor(ms / 864e5);
    var wait = d >= 1 ? Math.min(ms - d * 864e5 + 50, 864e5) : 3e4;
    gridSoonTimer = setTimeout(function () {
      mountGridSoonPills(root);
    }, wait);
  }
  var cdTimer = null;
  function cdHTML() {
    if (Date.now() >= CD_END) return "";
    return (
      '<p class="mp-cd" role="timer" aria-label="Countdown to September 11, 2027"><span class="mp-cd-in" aria-hidden="true">' +
      ["d", "h", "m", "s"]
        .map(function (u) {
          return '<span class="mp-cd-box"><span class="mp-cd-n" data-u="' + u + '"></span></span>';
        })
        .join("") +
      "</span></p>"
    );
  }
  /* Checkout gate (dc t695u): clothing can go in the bag, but payment stays
   * off until CD_END (2027-09-11 00:00 America/Toronto — same instant as the
   * shop drop ticker and catalog launchAt/shipsAt). The pay button is replaced
   * by a live countdown that collapses units as the date gets closer. VIP and
   * Stars are bought on their own pages. */
  var coTimer = null, cartCatalogLoading = null, cartCatalogTried = false;
  function vipOnlyCart() {
    var cart = MP.readCart();
    return cart.length > 0 && cart.every(function (line) {
      var product = MP.PRODUCTS[line.id];
      return product && (n(product) || starsPack(product)) && Number(line.qty) > 0;
    });
  }
  function checkoutLocked() {
    return Date.now() < CD_END && !vipOnlyCart();
  }
  function checkoutCountdownLabel(ms) {
    var t = Math.max(0, Math.floor(ms / 1e3));
    var d = Math.floor(t / 86400);
    var h = Math.floor((t % 86400) / 3600);
    var m = Math.floor((t % 3600) / 60);
    function unit(n, one, many) { return n + " " + (1 === n ? one : many); }
    /* "In 281 days" (dc, Dec 3) */
    if (d >= 7) return "In " + unit(d, "day", "days");
    if (d >= 1) return "In " + unit(d, "day", "days") + " " + unit(h, "hour", "hours");
    if (h >= 1) return "In " + unit(h, "hour", "hours") + " " + unit(m, "minute", "minutes");
    return "In " + unit(Math.max(1, m), "minute", "minutes");
  }
  function checkoutGate() {
    if (coTimer) (clearTimeout(coTimer), (coTimer = null));
    var b = document.getElementById("checkout-btn");
    if (!b) return;
    var ms = CD_END - Date.now();
    if (!checkoutLocked()) {
      if (b.classList.contains("is-soon")) {
        b.classList.remove("is-soon");
        b.disabled = !1;
        b.removeAttribute("aria-disabled");
        b.textContent = "Purchase";
      }
      return;
    }
    b.classList.add("is-soon");
    /* stays tappable: a tap explains the wait in an info pill (per dc, Dec 8) */
    b.disabled = !1;
    b.removeAttribute("aria-disabled");
    b.textContent = checkoutCountdownLabel(ms);
    var step = ms > 7 * 864e5 ? 6e4 : ms > 36e5 ? 1e3 : 1e3;
    coTimer = setTimeout(checkoutGate, step);
  }
  document.addEventListener("visibilitychange", function () {
    document.hidden || checkoutGate();
  });
  function mountCountdown(el) {
    if (cdTimer) (clearInterval(cdTimer), (cdTimer = null));
    if (!el) return;
    var groups = {};
    el.querySelectorAll("[data-u]").forEach(function (b) {
      groups[b.dataset.u] = { el: b, val: "" };
    });
    function pad(n) {
      return n < 10 ? "0" + n : "" + n;
    }
    function cell(ch) {
      return '<span class="mp-cd-c"><b>' + ch + "</b></span>";
    }
    function set(u, v, roll) {
      var g = groups[u];
      if (g.val === v) return;
      if (g.val.length !== v.length) {
        g.el.innerHTML = v.split("").map(cell).join("");
        g.val = v;
        return;
      }
      var cs = g.el.children;
      for (var i = 0; i < v.length; i++) {
        if (v[i] === g.val[i]) continue;
        var c = cs[i];
        while (c.children.length > 1) c.removeChild(c.firstChild);
        var old = c.firstChild;
        if (!roll) {
          old.textContent = v[i];
          continue;
        }
        old.className = "out";
        var nb = document.createElement("b");
        nb.className = "in";
        nb.textContent = v[i];
        c.appendChild(nb);
      }
      g.val = v;
    }
    function tick(roll) {
      if (!el.isConnected) return (clearInterval(cdTimer), (cdTimer = null));
      var ms = CD_END - Date.now();
      if (ms <= 0) {
        clearInterval(cdTimer);
        cdTimer = null;
        el.remove();
        return;
      }
      var t = Math.floor(ms / 1e3);
      set("d", "" + Math.floor(t / 86400), roll);
      set("h", pad(Math.floor((t % 86400) / 3600)), roll);
      set("m", pad(Math.floor((t % 3600) / 60)), roll);
      set("s", pad(t % 60), roll);
    }
    tick(false);
    if (el.isConnected)
      cdTimer = setInterval(function () {
        tick(true);
      }, 1e3);
  }

  /* Misery Globe tile: a wireframe globe (meridians + parallels) drawn on a
   * small canvas, rotating about a tilted axis. Front lines are crisp, back
   * lines faint, so it reads as a sphere. Colour comes from the canvas's CSS
   * `color` (navy on the light photo tile, ice blue on the dark one), so it
   * follows the theme. One frame only under prefers-reduced-motion; pauses
   * when off screen or the tab is hidden; stops itself when the grid is
   * re-rendered (canvas detached). No dependencies. */
  /* Live pins: soft glowing dots on the Globe tile for roughly where members
   * are, by country only. GET /api/globe/pins returns aggregated counts
   * {members:{CC:n}, online:{CC:n}} (no names, no per-user data); each
   * country is drawn at its centroid (static table below, ISO 3166-1
   * alpha-2 -> lat,lon). Size/brightness scale with the member count; online
   * countries get a slow outward ping. Fetched once per 5 min; any failure
   * (404 before the Worker ships, offline, bad JSON) just means no pins. */
  var PIN_CC = "AD42.5,1.6;AE23.4,53.8;AF33.9,67.7;AG17.1,-61.8;AI18.2,-63.1;AL41.2,20.2;AM40.1,45;AN12.2,-69.1;AO-11.2,17.9;AQ-75.3,-0.1;AR-38.4,-63.6;AS-14.3,-170.1;AT47.5,14.6;AU-25.3,133.8;AW12.5,-70;AZ40.1,47.6;BA43.9,17.7;BB13.2,-59.5;BD23.7,90.4;BE50.5,4.5;BF12.2,-1.6;BG42.7,25.5;BH25.9,50.6;BI-3.4,29.9;BJ9.3,2.3;BM32.3,-64.8;BN4.5,114.7;BO-16.3,-63.6;BR-14.2,-51.9;BS25,-77.4;BT27.5,90.4;BV-54.4,3.4;BW-22.3,24.7;BY53.7,28;BZ17.2,-88.5;CA56.1,-106.3;CC-12.2,96.9;CD-4,21.8;CF6.6,20.9;CG-0.2,15.8;CH46.8,8.2;CI7.5,-5.5;CK-21.2,-159.8;CL-35.7,-71.5;CM7.4,12.4;CN35.9,104.2;CO4.6,-74.3;CR9.7,-83.8;CU21.5,-77.8;CV16,-24;CX-10.4,105.7;CY35.1,33.4;CZ49.8,15.5;DE51.2,10.5;DJ11.8,42.6;DK56.3,9.5;DM15.4,-61.4;DO18.7,-70.2;DZ28,1.7;EC-1.8,-78.2;EE58.6,25;EG26.8,30.8;EH24.2,-12.9;ER15.2,39.8;ES40.5,-3.7;ET9.1,40.5;FI61.9,25.7;FJ-16.6,179.4;FK-51.8,-59.5;FM7.4,150.6;FO61.9,-6.9;FR46.2,2.2;GA-0.8,11.6;GB55.4,-3.4;GD12.3,-61.6;GE42.3,43.4;GF3.9,-53.1;GG49.5,-2.6;GH7.9,-1;GI36.1,-5.3;GL71.7,-42.6;GM13.4,-15.3;GN9.9,-9.7;GP17,-62.1;GQ1.7,10.3;GR39.1,21.8;GS-54.4,-36.6;GT15.8,-90.2;GU13.4,144.8;GW11.8,-15.2;GY4.9,-58.9;GZ31.4,34.3;HK22.4,114.1;HM-53.1,73.5;HN15.2,-86.2;HR45.1,15.2;HT19,-72.3;HU47.2,19.5;ID-0.8,113.9;IE53.4,-8.2;IL31,34.9;IM54.2,-4.5;IN20.6,79;IO-6.3,71.9;IQ33.2,43.7;IR32.4,53.7;IS65,-19;IT41.9,12.6;JE49.2,-2.1;JM18.1,-77.3;JO30.6,36.2;JP36.2,138.3;KE-0,37.9;KG41.2,74.8;KH12.6,105;KI-3.4,-168.7;KM-11.9,43.9;KN17.4,-62.8;KP40.3,127.5;KR35.9,127.8;KW29.3,47.5;KY19.5,-80.6;KZ48,66.9;LA19.9,102.5;LB33.9,35.9;LC13.9,-61;LI47.2,9.6;LK7.9,80.8;LR6.4,-9.4;LS-29.6,28.2;LT55.2,23.9;LU49.8,6.1;LV56.9,24.6;LY26.3,17.2;MA31.8,-7.1;MC43.8,7.4;MD47.4,28.4;ME42.7,19.4;MG-18.8,46.9;MH7.1,171.2;MK41.6,21.7;ML17.6,-4;MM21.9,96;MN46.9,103.8;MO22.2,113.5;MP17.3,145.4;MQ14.6,-61;MR21,-10.9;MS16.7,-62.2;MT35.9,14.4;MU-20.3,57.6;MV3.2,73.2;MW-13.3,34.3;MX23.6,-102.6;MY4.2,102;MZ-18.7,35.5;NA-23,18.5;NC-20.9,165.6;NE17.6,8.1;NF-29,168;NG9.1,8.7;NI12.9,-85.2;NL52.1,5.3;NO60.5,8.5;NP28.4,84.1;NR-0.5,166.9;NU-19.1,-169.9;NZ-40.9,174.9;OM21.5,55.9;PA8.5,-80.8;PE-9.2,-75;PF-17.7,-149.4;PG-6.3,144;PH12.9,121.8;PK30.4,69.3;PL51.9,19.1;PM46.9,-56.3;PN-24.7,-127.4;PR18.2,-66.6;PS32,35.2;PT39.4,-8.2;PW7.5,134.6;PY-23.4,-58.4;QA25.4,51.2;RE-21.1,55.5;RO45.9,25;RS44,21;RU61.5,105.3;RW-1.9,29.9;SA23.9,45.1;SB-9.6,160.2;SC-4.7,55.5;SD12.9,30.2;SE60.1,18.6;SG1.4,103.8;SH-24.1,-10;SI46.2,15;SJ77.6,23.7;SK48.7,19.7;SL8.5,-11.8;SM43.9,12.5;SN14.5,-14.5;SO5.2,46.2;SR3.9,-56;ST0.2,6.6;SV13.8,-88.9;SY34.8,39;SZ-26.5,31.5;TC21.7,-71.8;TD15.5,18.7;TF-49.3,69.3;TG8.6,0.8;TH15.9,101;TJ38.9,71.3;TK-9,-171.9;TL-8.9,125.7;TM39,59.6;TN33.9,9.5;TO-21.2,-175.2;TR39,35.2;TT10.7,-61.2;TV-7.1,177.6;TW23.7,121;TZ-6.4,34.9;UA48.4,31.2;UG1.4,32.3;US37.1,-95.7;UY-32.5,-55.8;UZ41.4,64.6;VA41.9,12.5;VC13,-61.3;VE6.4,-66.6;VG18.4,-64.6;VI18.3,-64.9;VN14.1,108.3;VU-15.4,167;WF-13.8,-177.2;WS-13.8,-172.1;XK42.6,20.9;YE15.6,48.5;YT-12.8,45.2;ZA-30.6,22.9;ZM-13.1,27.8;ZW-19,29.2";
  var pinCent = null,
    pins = { at: 0, list: [], max: 1, p: null };
  function pinTable() {
    if (pinCent) return pinCent;
    pinCent = {};
    PIN_CC.split(";").forEach(function (r) {
      var ll = r.slice(2).split(",");
      pinCent[r.slice(0, 2)] = [(+ll[0] * Math.PI) / 180, (+ll[1] * Math.PI) / 180];
    });
    return pinCent;
  }
  function loadPins(done) {
    if (Date.now() - pins.at < 3e5) return done && done();
    if (pins.p) return pins.p.then(done);
    pins.p = fetch("https://api.misereperdue.com/api/globe/pins", { credentials: "omit" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (d) {
        var tb = pinTable(),
          list = [],
          max = 1,
          mem = (d && d.members) || {},
          onl = (d && d.online) || {};
        Object.keys(mem)
          .concat(Object.keys(onl))
          .forEach(function (cc) {
            var c = tb[cc];
            if (!c || list.some(function (p) { return p.cc === cc; })) return;
            var m = Math.max(+mem[cc] || 0, +onl[cc] || 0),
              o = +onl[cc] || 0;
            if (!(m > 0)) return;
            max = Math.max(max, m);
            // per-country phase so the pulses don't beat in sync
            var ph = ((cc.charCodeAt(0) * 31 + cc.charCodeAt(1)) % 97) / 97;
            list.push({ cc: cc, lat: c[0], lon: c[1], m: m, o: o, ph: ph });
          });
        pins.list = list.slice(0, 250);
        pins.max = max;
        var sum = function (o) { return Object.keys(o).reduce(function (a, k) { return a + (+o[k] || 0); }, 0); };
        pins.stats = { online: sum(onl), members: sum(mem), countries: Object.keys(mem).filter(function (k) { return +mem[k] > 0; }).length };
      })
      .catch(function () {
        pins.list = [];
      })
      .then(function () {
        pins.at = Date.now();
        pins.p = null;
      });
    return pins.p.then(done);
  }
  var pinSprite = null,
    pinSpriteKey = "";
  function pinGlow(colour, light) {
    var key = colour + light;
    if (pinSprite && pinSpriteKey === key) return pinSprite;
    var c = document.createElement("canvas");
    c.width = c.height = 64;
    var x = c.getContext("2d"),
      m = colour.match(/\d+(\.\d+)?/g) || [169, 215, 245],
      rgb = m[0] + "," + m[1] + "," + m[2],
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(" + rgb + "," + (light ? 0.55 : 0.9) + ")");
    g.addColorStop(0.35, "rgba(" + rgb + "," + (light ? 0.22 : 0.38) + ")");
    g.addColorStop(1, "rgba(" + rgb + ",0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    pinSpriteKey = key;
    return (pinSprite = c);
  }

  var globeStop = null;
  function mountGlobe(cv, options) {
    options = options || {};
    if (!options.decorative && globeStop) (globeStop(), (globeStop = null));
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d");
    if (!ctx) return;
    var rm = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var raf = 0,
      visible = true,
      running = true,
      frame = 0,
      colour = "",
      W = 0,
      H = 0,
      dpr = 1;
    var TILT = 0.38,
      PERIOD = 24000,
      t0 = performance.now();
    // Unit sphere geometry is invariant. Project once per frame and reuse both
    // hemisphere passes instead of recomputing trig for every sampled vertex.
    var mesh=[];
    function makeCurve(n,lat,lon,meridian,equator){
      var points=new Float64Array((n+1)*3),screen=new Float64Array(points.length);
      for(var i=0;i<=n;i++){var la=meridian?-Math.PI/2+i/n*Math.PI:lat,lo=meridian?lon:i/n*Math.PI*2,c=Math.cos(la),j=i*3;points[j]=c*Math.sin(lo);points[j+1]=Math.sin(la);points[j+2]=c*Math.cos(lo);}
      mesh.push({points:points,screen:screen,meridian:meridian,equator:equator});
    }
    for(var mi=0;mi<12;mi++)makeCurve(72,0,mi/12*Math.PI*2,true,false);
    [-60,-30,0,30,60].forEach(function(lat){makeCurve(120,lat*Math.PI/180,0,false,lat===0);});
    /* Size is measured only when the canvas resizes (ResizeObserver), not every frame: reading layout each
       frame forced a synchronous layout per frame while the nav pill animated (jank on every morph). */
    var sizeDirty = true;
    if (window.ResizeObserver) { try { new ResizeObserver(function () { sizeDirty = true; if (!raf && running && visible && cv.isConnected) raf = requestAnimationFrame(draw); }).observe(cv); } catch (e) {} }
    function size() {
      if (!sizeDirty && window.ResizeObserver) return;
      sizeDirty = false;
      var r = cv.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
      }
    }
    function rgba(a) {
      var m = colour.match(/\d+(\.\d+)?/g) || [10, 18, 48];
      return "rgba(" + m[0] + "," + m[1] + "," + m[2] + "," + a + ")";
    }
    function draw(now) {
      if (!cv.isConnected) return stop();
      if (frame++ % 60 === 0) colour = getComputedStyle(cv).color;
      size();
      if (W < 8 || H < 8) {
        // hidden panel (display:none): the IntersectionObserver kicks us when it's shown
        raf = 0;
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // Big, zoomed-in globe bleeding off the right/bottom edges; text overlays on the left.
      var R = options.compact ? Math.min(W,H)*.44 : Math.max(H * 0.95, W * 0.36),
        cx = options.compact ? W/2 : W - R * 0.62,
        cy = options.compact ? H/2 : H * 0.78;
      // halo behind the globe
      var halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.9);
      halo.addColorStop(0, rgba(0.16));
      halo.addColorStop(1, rgba(0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);
      var rot = rm && rm.matches ? 0.6 : (((now - t0) % PERIOD) / PERIOD) * Math.PI * 2;
      var ct = Math.cos(TILT),
        st = Math.sin(TILT),
        cr = Math.cos(-0.41),
        sr = Math.sin(-0.41);
      // sphere body + soft rim light
      var g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      g.addColorStop(0, rgba(0.1));
      g.addColorStop(1, rgba(0.02));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      // project lat/lon (radians) -> screen, returns z (towards viewer)
      function P(lat, lon, out) {
        var x = Math.cos(lat) * Math.sin(lon + rot),
          y = Math.sin(lat),
          z = Math.cos(lat) * Math.cos(lon + rot);
        var y2 = y * ct - z * st,
          z2 = y * st + z * ct;
        // axial tilt (~23.5deg, like Earth): roll the projected point in the screen plane
        out[0] = cx + (x * cr - y2 * sr) * R;
        out[1] = cy - (x * sr + y2 * cr) * R;
        out[2] = z2;
      }
      var pt=[0,0,0],cosRot=Math.cos(rot),sinRot=Math.sin(rot);
      mesh.forEach(function(line){
        var p=line.points,out=line.screen;
        for(var j=0;j<p.length;j+=3){var x=p[j]*cosRot+p[j+2]*sinRot,z=p[j+2]*cosRot-p[j]*sinRot,y2=p[j+1]*ct-z*st;
          out[j]=cx+(x*cr-y2*sr)*R;out[j+1]=cy-(x*sr+y2*cr)*R;out[j+2]=p[j+1]*st+z*ct;}
      });
      for(var pass=0;pass<2;pass++){
        var front=pass===1;
        mesh.forEach(function(line){
          ctx.beginPath();var pen=false,p=line.screen;
          for(var j=0;j<p.length;j+=3){var on=front?p[j+2]>=0:p[j+2]<0;if(on){if(pen)ctx.lineTo(p[j],p[j+1]);else{ctx.moveTo(p[j],p[j+1]);pen=true;}}else pen=false;}
          ctx.strokeStyle=rgba(front?(line.meridian ? .7 : line.equator ? .85 : .6):(line.meridian ? .14 : .12));
          ctx.lineWidth=front?(line.meridian?1.1:line.equator?1.4:1):.8;ctx.stroke();
        });
      }
      // outline
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(0.8);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // live pins (front hemisphere only, fading out towards the rim)
      if (!options.decorative && pins.list.length) {
        var light = document.documentElement.getAttribute("data-theme") === "light",
          still = rm && rm.matches,
          spr = pinGlow(colour || "rgb(169,215,245)", light),
          lmax = Math.log(1 + pins.max);
        ctx.save();
        for (var q = 0; q < pins.list.length; q++) {
          var pn = pins.list[q];
          P(pn.lat, pn.lon, pt);
          if (pt[2] < 0.04) continue;
          var fade = Math.min(1, (pt[2] - 0.04) / 0.3),
            s0 = 1.6 + 2.2 * (Math.log(1 + pn.m) / lmax),
            beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 900 + pn.ph * 6.283),
            gr = s0 * (3.6 + 1.6 * beat);
          ctx.globalCompositeOperation = light ? "source-over" : "lighter";
          ctx.globalAlpha = fade * (0.55 + 0.35 * beat);
          ctx.drawImage(spr, pt[0] - gr, pt[1] - gr, gr * 2, gr * 2);
          if (pn.o && !still) {
            // online now: a thin ring easing outwards every ~2.4s
            var k = (now / 2400 + pn.ph) % 1;
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = fade * (1 - k) * 0.7;
            ctx.beginPath();
            ctx.arc(pt[0], pt[1], s0 * (1.4 + 4.5 * k), 0, Math.PI * 2);
            ctx.strokeStyle = light ? rgba(0.9) : "rgba(235,246,255,0.9)";
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = fade * (pn.o ? 1 : 0.85);
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], s0 * 0.62, 0, Math.PI * 2);
          ctx.fillStyle = light ? rgba(0.95) : "#eef8ff";
          ctx.fill();
        }
        ctx.restore();
      }
      if (running && visible && !document.hidden && !(rm && rm.matches))
        raf = requestAnimationFrame(draw);
      else raf = 0;
    }
    function kick() {
      if (!raf && running && visible && !document.hidden) raf = requestAnimationFrame(draw);
    }
    function onVis() {
      document.hidden ? (cancelAnimationFrame(raf), (raf = 0)) : kick();
    }
    var io = window.IntersectionObserver
      ? new IntersectionObserver(function (es) {
          if (!cv.isConnected) return stop();
          visible = es[0].isIntersecting;
          visible ? kick() : (cancelAnimationFrame(raf), (raf = 0));
        })
      : null;
    io && io.observe(cv);
    document.addEventListener("visibilitychange", onVis);
    rm && rm.addEventListener && rm.addEventListener("change", kick);
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      io && io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      rm && rm.removeEventListener && rm.removeEventListener("change", kick);
    }
    if (!options.decorative) globeStop = stop;
    kick();
    if (!options.decorative) loadPins(function () {
      // redraw once data lands (needed for the single reduced-motion frame)
      running && (cancelAnimationFrame(raf), (raf = 0), kick());
    });
  }
  function y(t) {
    var e = document.querySelector('[data-view="' + t + '"]');
    e && e.click();
  }
  /* Globe tile account state (per dc): signed out it pitches "Sign up";
     signed in it reads "You're already signed up ✓" and the pill becomes "Post",
     which opens the Globe new-thread composer. chat.js fires "mp-auth" (and keeps
     window.MPAuthUser) on every sign-in/out; before that we go by the stored token. */
  var GP_ARROW =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="shake"><path d="M18.5 12L4.99997 12"/><path d="M13 18C13 18 19 13.5811 19 12C19 10.4188 13 6 13 6"/></svg>';
  var GP_CHECK =
    '<svg class="gp-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14L8.5 17.5L19 6.5"/></svg>';
  function gpSignedIn() {
    if (window.MPAuthUser !== undefined) return !!window.MPAuthUser;
    try {
      return !!localStorage.getItem("chat_token");
    } catch (e) {
      return !1;
    }
  }
  /* Globe tile, option 1 (per dc, Dec 8): titled "Globe", with a live line on top ("Live · 214 online",
     from the aggregated /api/globe/pins counts), and the newest Globe authors' faces next to Sign up.
     Signed in it greets you by name and counts the posts made since you last opened the Globe
     (localStorage "mp-globe-seen", set whenever the Globe view opens). Anything missing just hides. */
  var gpData = { at: 0, posts: null, p: null };
  function gpFeed() {
    if (Date.now() - gpData.at < 3e5 || gpData.p) return;
    gpData.p = fetch("https://api.misereperdue.com/api/feed?limit=15", { credentials: "omit" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { gpData.posts = (d && d.ok && (d.posts || d.items)) || null; })
      .catch(function () {})
      .then(function () { gpData.at = Date.now(); gpData.p = null; gpPaint(); });
    loadPins(gpPaint);
  }
  function gpSeen() { try { return +localStorage.getItem("mp-globe-seen") || 0; } catch (e) { return 0; } }
  function gpMarkSeen() { if (/^#?forum\b/.test(location.hash.replace(/^#\/?/, ""))) try { localStorage.setItem("mp-globe-seen", String(Date.now())); } catch (e) {} }
  window.addEventListener("hashchange", gpMarkSeen);
  gpMarkSeen();
  function gpK(n) { return n >= 1e4 ? Math.round(n / 1e3) + "k" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  /* Waving flag (per dc, Dec 8): the buyer's own country flag ripples like cloth in checkout and in the bag,
     nowhere else. The artwork is the same on every system: self-hosted SVGs (img/flags/, from flag-icons, MIT),
     never the emoji. window.MPWaveFlag(host, cc, w, h) fills a span with a canvas. Each frame the flag is
     redrawn in 1px columns on a travelling sine wave, pinned at the pole side; the far side of each fold is
     drawn slightly shorter (perspective), folds get light and shade plus a moving gloss (no shadow under it, per dc, Dec 9)
     so it reads as 3D. Rounded corners, a hairline edge. One still frame under reduced
     motion; one shared loop that sleeps off screen and in hidden tabs; plain text if the image can't load. */
  var wfSrcs = {};
  function wfSrc(cc, done) {
    var e = wfSrcs[cc];
    if (e) { e.img ? done(e.img) : e.err ? done(null) : e.q.push(done); return; }
    e = wfSrcs[cc] = { q: [done] };
    var im = new Image();
    im.onload = function () {
      var W = 160, H = 120, R = 14, c = document.createElement("canvas"), x = c.getContext("2d");
      c.width = W; c.height = H;
      x.beginPath(); x.moveTo(R, 0); x.arcTo(W, 0, W, H, R); x.arcTo(W, H, 0, H, R); x.arcTo(0, H, 0, 0, R); x.arcTo(0, 0, W, 0, R); x.closePath();
      x.save(); x.clip();
      try { x.drawImage(im, 0, 0, W, H); } catch (er) {}
      /* fabric: a faint top-lit gradient and a hairline edge */
      var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(255,255,255,.18)"); g.addColorStop(.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.14)");
      x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
      x.lineWidth = 3; x.strokeStyle = "rgba(0,0,0,.16)"; x.stroke();
      e.img = c; e.q.forEach(function (f) { f(c); }); e.q = [];
    };
    im.onerror = function () { e.err = !0; e.q.forEach(function (f) { f(null); }); e.q = []; };
    im.src = "img/flags/" + cc.toLowerCase() + ".svg";
  }
  var wfAll = [], wfRaf = 0, wfIO = window.IntersectionObserver ? new IntersectionObserver(function (en) { en.forEach(function (e) { e.target._wfVis = e.isIntersecting; }); wfKick(); }) : null;
  function wfKick() { if (!wfRaf && wfAll.length) wfRaf = requestAnimationFrame(wfLoop); }
  function wfDraw(cv, now, still) {
    var s = cv._wfImg; if (!s) return;
    var W = cv._wfW, H = cv._wfH, dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var x = cv.getContext("2d"), t = still ? 0.55 : now / 1000,
      pad = Math.max(2, Math.round(H * 0.14)), fw = W - pad * 2, fh = Math.min(H - pad * 2, fw * 0.75),
      ox = pad, oy = (H - fh) / 2 - 1, A = fh * 0.085, K = 4.6, SP = 5.2, i, u, ph, dy, d, hh, top;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    var col = function (k) { u = k / fw; ph = u * K - t * SP; d = 0.3 + u * 0.7; dy = Math.sin(ph) * A * d; hh = fh * (1 - 0.07 * d * (1 - Math.cos(ph)) / 2); top = oy + dy + (fh - hh) / 2; };
    for (i = 0; i < fw; i++) {
      col(i);
      x.drawImage(s, Math.floor(u * s.width), 0, Math.max(1, Math.ceil(s.width / fw)), s.height, ox + i, top, 1.05, hh);
    }
    /* light, shade and a travelling gloss, only on the flag (source-atop) */
    x.globalCompositeOperation = "source-atop";
    for (i = 0; i < fw; i++) {
      u = i / fw; ph = u * K - t * SP; d = 0.35 + u * 0.65;
      var sh = Math.cos(ph) * d, gl = Math.pow(Math.max(0, Math.cos(ph - 0.9)), 14) * d;
      x.fillStyle = sh > 0 ? "rgba(255,255,255," + (sh * 0.16 + gl * 0.38) + ")" : "rgba(0,0,0," + -sh * 0.32 + ")";
      x.fillRect(ox + i, 0, 1.05, H);
    }
    x.globalCompositeOperation = "source-over";
  }
  function wfLoop(now) {
    wfRaf = 0;
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, any = !1;
    wfAll = wfAll.filter(function (cv) { return cv.isConnected; });
    wfAll.forEach(function (cv) {
      if (!cv._wfImg || cv._wfVis === false || !cv.getClientRects().length) return;
      if (still && cv._wfDone) return;
      wfDraw(cv, now, still); cv._wfDone = !0; any = !0;
    });
    if (!still && any && !document.hidden) wfRaf = requestAnimationFrame(wfLoop);
  }
  document.addEventListener("visibilitychange", function () { document.hidden || wfKick(); });
  window.MPWaveFlag = function (host, cc, w, h) {
    if (!host) return;
    cc = String(cc || "").toUpperCase();
    if (host._wfCC === cc) return;
    host._wfCC = cc;
    host.textContent = ""; host.classList.remove("is-wave");
    if (!/^[A-Z]{2}$/.test(cc)) return;
    var cv = document.createElement("canvas");
    cv.className = "mp-wflag"; cv.setAttribute("aria-hidden", "true");
    cv._wfW = w || 26; cv._wfH = h || 22;
    cv.style.width = cv._wfW + "px"; cv.style.height = cv._wfH + "px";
    host.appendChild(cv); host.classList.add("is-wave");
    wfSrc(cc, function (img) {
      if (host._wfCC !== cc) return;
      if (!img) { host.textContent = cc; host.classList.remove("is-wave"); return; }
      cv._wfImg = img; wfAll.push(cv); wfIO && wfIO.observe(cv); wfKick();
    });
  };
  /* The buyer's country for the bag (same cached lookup as checkout: /api/geo, Cloudflare's own request data). */
  function bagGeo() {
    try { var c = sessionStorage.getItem("mp-geo-cc"); if (c) return Promise.resolve(c); } catch (e) {}
    return fetch("/api/geo").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var cc = j && typeof j.country_code === "string" ? j.country_code.toUpperCase() : "";
      if (cc) try { sessionStorage.setItem("mp-geo-cc", cc); } catch (e) {}
      return cc;
    }).catch(function () { return ""; });
  }
  function gpPaint() {
    var e = document.querySelector("#shop-grid .globe-promo");
    if (!e) return;
    var on = gpSignedIn(),
      u = window.MPAuthUser,
      st = pins.stats || {},
      posts = gpData.posts || [],
      live = e.querySelector(".gp-live"),
      t = e.querySelector(".gp-title"),
      l = e.querySelector(".gp-line"),
      a = e.querySelector(".gp-acct"),
      f = e.querySelector(".gp-faces"),
      rd = e.querySelector(".gp-read");
    if (live) {
      live.hidden = !(st.online > 0);
      live.lastChild.textContent = st.online > 0 ? (on ? gpK(st.online) + " online now" : "Live \u00b7 " + gpK(st.online) + " online") : "";
    }
    var name = on && u && u.username ? String(u.username).toLowerCase() : "";
    t && (t.textContent = name ? "Welcome back, " + name : "Globe");
    var line;
    if (on) {
      var seen = gpSeen(),
        n = seen ? posts.filter(function (p) { return +p.createdAt > seen && (!name || String(p.author || "").toLowerCase() !== name); }).length : 0;
      line = !posts.length ? "You\u2019re already signed up" + GP_CHECK : n ? (n >= 15 ? "15+" : n) + " new post" + (n === 1 ? "" : "s") + " since you left" : seen ? "You\u2019re all caught up" + GP_CHECK : "See what\u2019s new on the Globe";
    } else line = "Sign up for the best community on the internet";
    l && l.innerHTML !== line && (l.innerHTML = line);
    a && (a.innerHTML = (on ? "Post" : "Sign up") + GP_ARROW);
    rd && (rd.hidden = !on);
    if (f) {
      var C = window.MPChat, who = [], seenN = {};
      if (!on && C && C.avatarNode) posts.forEach(function (p) { var k = String(p.author || "").toLowerCase(); if (k && !seenN[k] && who.length < 3) { seenN[k] = 1; who.push(p); } });
      var key = on ? "" : who.map(function (p) { return p.author; }).join(",") + "|" + (st.members || 0);
      if (f._k !== key) {
        f._k = key;
        f.innerHTML = "";
        who.forEach(function (p) { var i = p.authorInfo || {}; try { f.appendChild(C.avatarNode(p.author, i.avatar, "sm", i.hasAvatarImg ? i.avatarV : void 0)); } catch (x) {} });
        var more = (st.members || 0) - who.length;
        who.length && more > 0 && f.insertAdjacentHTML("beforeend", "<small>+" + gpK(more) + "</small>");
      }
      f.hidden = on || !f.childNodes.length;
    }
    e.setAttribute("aria-label", on ? "Globe. " + (name ? "Welcome back, " + name : "You\u2019re signed in") : "Globe. Sign up for the best community on the internet");
  }
  function gpAuth() {
    var e = document.querySelector("#shop-grid .globe-promo");
    if (!e) return;
    var on = gpSignedIn();
    gpMe(e, on);
    e.setAttribute("data-auth", on ? "in" : "out");
    gpPaint();
    gpFeed();
  }
  // Signed in (per dc): the user's avatar + active badge sit bottom-right, level
  // with the pill row, built with chat.js's own avatar/badge renderers. Rebuilt
  // only when the user, avatar or badge changes (chat.js re-emits "mp-auth"
  // whenever it redraws its own profile avatar).
  function gpMe(e, on) {
    var m = e.querySelector(".gp-me"),
      u = on && window.MPAuthUser,
      C = window.MPChat;
    if (!m) return;
    if (!u || !C || !C.avatarNode) return ((m.hidden = !0), (m.innerHTML = ""), void (m._k = ""));
    var v = u.hasAvatarImg ? u.avatarV : void 0,
      b = (C.badgeFor && C.badgeFor(u)) || "",
      k = [u.username, v, window._myAvatarDataUrl ? window._myAvatarDataUrl.length : 0, b].join("|");
    m.hidden = !1;
    if (m._k === k) return;
    m._k = k;
    var w = C.avatarNode(u.username, u.avatar, null, v);
    b && w.insertAdjacentHTML("beforeend", b);
    m.innerHTML = "";
    m.appendChild(w);
  }
  // Signed in: the avatar opens your profile. Post goes to the Globe and presses its "New thread"
  // button once it has rendered, pressing again if the Globe's own first render
  // replaced it, until the composer is up (gives up after ~6 s).
  function gpAct(act) {
    if (!gpSignedIn()) return y("journal");
    if ("read" === act) return y("forum");
    /* Avatar (per dc): go to the Globe, then open your profile view there. */
    if ("profile" === act) {
      /* Bottom dock: the profile grows out of the dock right here, no trip to the Globe. */
      if (document.documentElement.classList.contains("mp-bnav") && window.MPOpenMyProfileView && MPOpenMyProfileView()) return;
      y("forum");
      var tries = 0;
      /* Start after the route's hashchange has fired: profiles close on navigation. */
      return void setTimeout(function open() {
        var bar = document.querySelector("#forum.on .chat-head");
        if (bar && bar.getClientRects().length && window.MPOpenMyProfileView) return void window.MPOpenMyProfileView();
        ++tries < 40 ? setTimeout(open, 100) : window.MPOpenProfile && window.MPOpenProfile();
      }, 160);
    }
    y("forum");
    /* Globe is the feed (#456): Post focuses its composer */
    setTimeout(function () { window.MPFeed && MPFeed.compose && MPFeed.compose(); }, 160);
  }
  document.addEventListener("mp-auth", gpAuth);
  window.addEventListener("storage", function (e) {
    "chat_token" === e.key && window.MPAuthUser === undefined && gpAuth();
  });
  var b = "";
  function k() {
    var t = document.getElementById("shop-grid");
    if (!t) return Promise.resolve();
    var e = v();
    if (e) {
      e.forEach(function (t) { MP.PRODUCTS[t.id] = t; });
      n(e);
    } else {
      t.innerHTML = '<div class="lg-spin-wrap"><span class="lg-spin" role="status" aria-label="Loading products"></span></div>';
    }
    return m().then(function (list) {
      list && list.length ? n(list) : e || n(list);
    });
    function n(e) {
      if (e && e.length) {
        e = e.slice().sort(function (p, q) { return shopRank(p) - shopRank(q); });
        var n = e
          .map(function (t) {
            return t.id + "|" + (s(t) || "") + "|" + (t.price || "") + "|" + c(t).join(",");
          })
          .join(";");
        (n === b && t.querySelector("[data-product]")) ||
          ((b = n),
          (t.innerHTML =
            '<div class="product-card globe-promo" role="button" tabindex="0" aria-label="Globe. Sign up for the best community on the internet"><div class="tile-wrap gp-photo"><canvas class="gp-canvas" aria-hidden="true"></canvas><div class="gp-text"><span class="gp-live" hidden><i aria-hidden="true"></i><span></span></span><strong class="gp-title">Globe</strong><span class="gp-line">Sign up for the best community on the internet</span><div class="gp-acts"><span class="gp-acct" role="button" tabindex="0">Sign up<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-hi="shake"><path d="M18.5 12L4.99997 12"/><path d="M13 18C13 18 19 13.5811 19 12C19 10.4188 13 6 13 6"/></svg></span><span class="gp-read" data-act="read" role="button" tabindex="0" hidden>Read</span><span class="gp-faces" aria-hidden="true" hidden></span></div></div><span class="gp-me" data-act="profile" role="button" tabindex="0" aria-label="Your profile" hidden></span></div></div>' +
            '<button type="button" class="a2hs" hidden><span class="a2hs-ico" aria-hidden="true"><img src="/img/app-icon-tint-180.png?v=22" alt="" width="26" height="26" decoding="async"></span><span class="a2hs-t">Get the App</span></button>' +
            cdHTML() +
            e.map(g).join("") +
            (f
              ? '<p class="meta" style="margin-top:10px;font-size:12px">Note: ' + l(f) + "</p>"
              : "")),
          checkoutStatus(),
          t.querySelectorAll("[data-product]").forEach(function (t) {
            ((t.onclick = function () {
              __mpShopFromList = !0;
              w(t.dataset.product, t.querySelector(".tile-wrap"));
            }),
              (t.onkeydown = function (e) {
                if (e.key!=="Enter"&&e.key!==" ")return;
                e.preventDefault();__mpShopFromList=true;w(t.dataset.product,t.querySelector(".tile-wrap"),true);
              }));
          }),
          (function (t) {
            var e = t.querySelector(".globe-promo");
            if (e) {
              ((e.onclick = function () {
                y("forum");
              }),
                (e.onkeydown = function (t) {
                  ("Enter" !== t.key && " " !== t.key) || (t.preventDefault(), y("forum"));
                }));
              e.querySelectorAll(".gp-acct, .gp-me, .gp-read").forEach(function (n) {
                var go = function () {
                  gpAct(n.getAttribute("data-act"));
                };
                ((n.onclick = function (t) {
                  (t.stopPropagation(), go());
                }),
                  (n.onkeydown = function (t) {
                    ("Enter" !== t.key && " " !== t.key) ||
                      (t.preventDefault(), t.stopPropagation(), go());
                  }));
              });
              gpAuth();
              mountGlobe(e.querySelector(".gp-canvas"));
            }
            mountA2HS(t.querySelector(".a2hs"));
            mountCountdown(t.querySelector(".mp-cd"));
            mountGridSoonPills(t);
          })(t));
      } else
        t.innerHTML =
          '<p class="meta" style="font-size:15px">Nothing in the shop yet.</p>' +
          (f
            ? '<p class="meta" style="margin-top:10px;font-size:12px">Note: ' + l(f) + "</p>"
            : "");
    }
  }
  // Minimal "Add to Home Screen" row under the Globe tile. Hidden once installed.
  // Chrome/Android: uses the captured install prompt. iOS Safari: tap shows the Share hint.
  var a2hsEvt = null;
  window.addEventListener("beforeinstallprompt", function (ev) {
    ev.preventDefault();
    a2hsEvt = ev;
  });
  window.addEventListener("appinstalled", function () {
    var b = document.querySelector(".a2hs");
    if (b) b.hidden = true;
  });
  function mountA2HS(b) {
    if (!b) return;
    var installed =
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      !!navigator.standalone;
    if (installed) return;
    b.hidden = false;
    var txt = b.querySelector(".a2hs-t");
    b.onclick = function () {
      if (a2hsEvt) {
        a2hsEvt.prompt();
        a2hsEvt.userChoice &&
          a2hsEvt.userChoice.then(function (r) {
            if (r && r.outcome === "accepted") b.hidden = true;
          });
        a2hsEvt = null;
        return;
      }
      var open = b.classList.toggle("is-hint");
      txt.textContent = open ? "Tap Share, then \u201cAdd to Home Screen\u201d" : "Get the App";
    };
  }
  /* Clothing (per dc t695u): add to bag as usual; payment waits on the CD_END countdown. */
  function M(t, e) {
    var note = "";
    if (!1 === t.available && !t.preorder) return '<span class="pill-soon">' + soonLabel() + "</span>";
    var n = (function (t, e) {
      var n = t + ":" + (e || "one"),
        a = MP.readCart().find(function (t) {
          return t.key === n;
        });
      return (a && parseInt(a.qty, 10)) || 0;
    })(t.id, e);
    return n
      ? '<div class="in-bag"><span class="in-bag-label">In your bag</span><div class="bag-stepper"><button type="button" data-step="-1" aria-label="Remove one">−</button><span>' +
          n +
          '</span><button type="button" data-step="1" aria-label="Add one">+</button></div></div>' + note
      : '<button class="btn accent morph-btn" id="add-bag" type="button"><span class="lbl">Add to bag</span><svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 14L8.5 17.5L19 6.5"/></svg></button>' + note;
  }
  function P(t, e) {
    var n = document.getElementById("bag-action");
    /* Add to bag (dc, Dec 3: the transition was broken): the pill morphs into a check circle, then the
       "In your bag" stepper fades up in its place. Driven by the Web Animations API so global button
       transition rules can't flatten it. */
    var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    function a(fadeIn) {
      ((n.innerHTML = M(t, e())),
        fadeIn && !still && n.firstElementChild && n.firstElementChild.animate &&
          n.firstElementChild.animate([{ opacity: 0, transform: "translateY(6px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.32,.72,0,1)" }),
        (function () {
          var o = document.getElementById("add-bag");
          o &&
            (o.onclick = function () {
              if (o.classList.contains("done")) return;
              window.haptic && window.haptic(20);
              MP.addItem(t.id, e());
              q();
              var r = o.getBoundingClientRect();
              o.classList.add("done");
              if (still || !o.animate) { setTimeout(function () { a(); }, 600); return; }
              o.animate([{ width: r.width + "px", height: r.height + "px", borderRadius: r.height / 2 + "px" }, { width: "52px", height: "52px", borderRadius: "26px" }], { duration: 420, easing: "cubic-bezier(.32,.72,0,1)" });
              var lb = o.querySelector(".lbl"); lb && lb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: "ease-out", fill: "forwards" });
              setTimeout(function () {
                if (!o.isConnected) return;
                o.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.85)" }], { duration: 160, easing: "ease-in", fill: "forwards" }).onfinish = function () { a(true); };
              }, 820);
            });
          n.querySelectorAll("[data-step]").forEach(function (n) {
            n.onclick = function () {
              var o = t.id + ":" + (e() || "one"),
                i = MP.readCart().find(function (t) {
                  return t.key === o;
                });
              (MP.setQty(o, (i ? i.qty : 0) + +n.dataset.step), q(), a());
            };
          });
        })());
    }
    n && a();
  }
  var openingCleanup=null;
  function productOrigin(tile) {
    if (!tile || !tile.isConnected || !tile.getClientRects().length) return null;
    var picture=tile.querySelector("img"), box=tile.getBoundingClientRect(), style=getComputedStyle(tile);
    if(box.width<1||box.height<1||box.bottom<0||box.top>innerHeight)return null;
    var shop=tile.closest("#shop");
    return {box:box, tile:tile, shop:shop, shopBox:shop&&shop.getBoundingClientRect(), url:picture&&picture.complete&&picture.naturalWidth?picture.currentSrc||picture.src:"", radius:style.borderRadius, fill:style.backgroundColor};
  }
  function stagePoster(hero, url) {
    if (!hero || !url) return;
    var stage=hero.querySelector(".vip-3d-stage");
    if(!stage||stage.querySelector("canvas,img"))return;
    var poster=document.createElement("img");
    poster.className="mp-product-poster";poster.alt="";poster.src=url;
    hero.insertBefore(poster,stage);
    var observer=new MutationObserver(function(){
      if(!hero.isConnected||!stage.querySelector("canvas,img"))return;
      observer.disconnect();
      requestAnimationFrame(function(){requestAnimationFrame(function(){if(poster.isConnected)poster.remove();});});
    });
    observer.observe(stage,{childList:true});
    setTimeout(function(){observer.disconnect();},12000);
  }
  function revealProduct(view, origin) {
    var panel=view.closest("#product"),hero=view.querySelector(".article-card > :is(.carousel,.vip-3d)");
    if(!panel||!hero||!panel.classList.contains("on"))return;
    stagePoster(hero,origin&&origin.url);
    if(!origin||!hero.animate||(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches))return;
    var end=hero.getBoundingClientRect(), from=origin.box;
    if(!end.width||!end.height)return;
    var layer=document.createElement("div"), frames=[], animations=[], watch, exitCleanup;
    layer.className="mp-product-flight";layer.setAttribute("aria-hidden","true");
    Object.assign(layer.style,{left:end.left+"px",top:end.top+"px",width:end.width+"px",height:end.height+"px",
      backgroundColor:origin.fill||"transparent",borderRadius:getComputedStyle(hero).borderRadius});
    if(origin.url) {
      var img=document.createElement("img");img.alt="";img.src=origin.url;layer.appendChild(img);
    }
    if(origin.url){
      var dx=from.left-end.left,dy=from.top-end.top,sx=from.width/end.width,sy=from.height/end.height;
      document.body.appendChild(layer);
      if(origin.shop&&origin.shopBox&&!origin.shop.classList.contains("on")){
        var shop=origin.shop, sb=origin.shopBox, inert=shop.inert;
        shop.style.setProperty("--mp-exit-top",sb.top+"px");shop.style.setProperty("--mp-exit-left",sb.left+"px");
        shop.style.setProperty("--mp-exit-width",sb.width+"px");shop.inert=true;
        shop.classList.add("mp-shop-exit");origin.tile.classList.add("mp-shop-origin");
        var fade=shop.animate([{opacity:1},{opacity:0}],{duration:155,easing:"ease-out",fill:"both"});
        exitCleanup=function(){
          shop.classList.remove("mp-shop-exit");origin.tile.classList.remove("mp-shop-origin");shop.inert=inert;
          shop.style.removeProperty("--mp-exit-top");shop.style.removeProperty("--mp-exit-left");shop.style.removeProperty("--mp-exit-width");
          fade.cancel();exitCleanup=null;
        };
        fade.onfinish=function(){if(exitCleanup)exitCleanup();};
      }
      frames=[
        {offset:0,transform:"translate3d("+dx+"px,"+dy+"px,0) scale("+sx+","+sy+")", opacity:1,borderRadius:origin.radius},
        {offset:.72,transform:"none",opacity:1,borderRadius:getComputedStyle(hero).borderRadius},
        {offset:1,transform:"none",opacity:0,borderRadius:getComputedStyle(hero).borderRadius}
      ];
      animations.push(layer.animate(frames,{duration:350,easing:"cubic-bezier(.22,.74,.16,1)",fill:"both"}));
      animations.push(hero.animate([{opacity:0},{opacity:0,offset:.64},{opacity:1}],{duration:325,fill:"both"}));
    }else{
      animations.push(hero.animate([{opacity:.46,transform:"translateY(10px) scale(.98)"},{opacity:1,transform:"none"}],{duration:260,easing:"cubic-bezier(.22,.74,.16,1)"}));
    }
    view.querySelectorAll(".article-card > :not(.carousel):not(.vip-3d)").forEach(function(el){
      animations.push(el.animate([{opacity:0,transform:"translateY(9px)"},{opacity:1,transform:"none"}],
        {duration:240,delay:55,fill:"backwards",easing:"cubic-bezier(.22,.74,.16,1)"}));
    });
    function cleanup(){
      if(openingCleanup!==cleanup)return;
      openingCleanup=null;
      if(watch)watch.disconnect();
      window.removeEventListener("resize",cleanup);
      animations.forEach(function(a){a.cancel();});
      if(exitCleanup)exitCleanup();
      layer.remove();
    }
    openingCleanup=cleanup;
    animations[0].onfinish=cleanup;
    window.addEventListener("resize",cleanup,{once:true});
    watch=new MutationObserver(function(){if(!panel.classList.contains("on"))cleanup();});
    watch.observe(panel,{attributes:true,attributeFilter:["class"]});
  }
  function w(o, tile, keyboard) {
    if(openingCleanup)openingCleanup();
    var origin=productOrigin(tile);
    (t && (t(), (t = null)), e && (e(), (e = null)));
    var i = MP.PRODUCTS[o];
    if (i) {
      var r,
        s = c(i),
        p = document.getElementById("product-view"),
        f = null;
      var sk = starsPack(i) && i.sizes && i.sizes.length ? starsSizes(i) : null;
      (n(i) &&
        i.sizes &&
        i.sizes.length > 1 &&
        (f = i.sizes.slice().sort(function (t, e) {
          return parseFloat(t) - parseFloat(e);
        })),
        (r = n(i)
          ? vipTerms(i)
          : sk
          ? '<div class="stars-packs" role="group" aria-label="Star packs">' +
            sk.map(function (t, e) {
              return '<button type="button" data-size="' + l(t) + '"' + (0 === e ? ' class="on"' : "") + '><span class="sp-n">' +
                (window.MPStar ? MPStar() : "\u2605") + " " + l(t) + '</span><span class="sp-p">' + cad(i.priceBySize[t]) + "</span></button>";
            }).join("") +
            "</div>" +
            (mpTok() ? "" : '<p class="stars-note">Sign in so your purchase of stars reflects in your account.</p>')
          : f
          ? '<div class="member-segs" role="group" aria-label="Membership amount">' +
            f
              .map(function (t, e) {
                return (
                  '<button type="button" data-amt="' +
                  l(t) +
                  '"' +
                  (0 === e ? ' class="on"' : "") +
                  ">$" +
                  l(t) +
                  "</button>"
                );
              })
              .join("") +
            "</div>"
          : i.sizes && i.sizes.length
            ? (i.optionName && !/size/i.test(i.optionName)
                ? '<div class="option-label">' + l(i.optionName) + "</div>"
                : "") +
              '<div class="sizes">' +
              i.sizes
                .map(function (t, e) {
                  return (
                    '<button type="button" data-size="' +
                    l(t) +
                    '"' +
                    (0 === e ? ' class="on"' : "") +
                    ">" +
                    l(t) +
                    "</button>"
                  );
                })
                .join("") +
              "</div>"
            : '<div style="height:12px"></div>'));
      var v,
        h =
          '<div class="vip-3d-hint"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" data-hi="rotate"><circle cx="12" cy="12" r="10"/><path d="M2 12C7.18491 16.8269 16.4642 16.3877 22 12.3556"/><path d="M11.5368 2C6.98945 6.5 6.48414 17 11.9941 22"/></svg><span>Drag to spin</span></div></div>',
        g = n(i)
          ? '<div class="vip-3d"><div class="vip-3d-stage"></div>' + h
          : a(i)
            ? '<div class="vip-3d mask-3d"><div class="vip-3d-stage"></div>' + h
            : sk
              ? '<div class="vip-3d stars-3d"><div class="vip-3d-stage" data-pack="' + l(sk[0]) + '"></div>' + h
            : (function (t, e) {
                var n = (t && t.length ? t : []).filter(Boolean);
                if (!n.length)
                  return (
                    '<div class="carousel"><div class="carousel-track">' +
                    u(e, "flex:none;width:100%") +
                    "</div></div>"
                  );
                var a = n
                    .map(function (t, n) {
                      return (
                        '<img src="' +
                        l(d(t, 1200)) +
                        '" alt="' +
                        l(e) +
                        (n ? " " + (n + 1) : "") +
                        '" decoding="async" draggable="false"' +
                        (n ? ' loading="lazy"' : ' fetchpriority="high"') +
                        ">"
                      );
                    })
                    .join(""),
                  o =
                    n.length > 1
                      ? '<div class="car-dots">' +
                        n
                          .map(function (t, e) {
                            return (
                              '<span data-dot="' +
                              e +
                              '"' +
                              (0 === e ? ' class="on"' : "") +
                              "></span>"
                            );
                          })
                          .join("") +
                        "</div>"
                      : "",
                  i =
                    n.length > 1
                      ? '<button type="button" class="car-btn prev" aria-label="Previous image"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6C15 6 9.00001 10.4189 9 12C8.99999 13.5812 15 18 15 18"/></svg></button><button type="button" class="car-btn next" aria-label="Next image"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18"/></svg></button>'
                      : "";
                return (
                  '<div class="carousel"><div class="carousel-track">' +
                  a +
                  "</div></div>" +
                  (n.length > 1
                    ? '<div class="carousel-controls">' +
                      o +
                      '<div class="car-nav">' +
                      i +
                      "</div></div>"
                    : "")
                );
              })(s, i.name);
      ((p.innerHTML =
        '<div class="forum-head shop-product-head"><button type="button" class="shop-back" id="shop-back" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5.5 8.5 12l6.5 6.5"/></svg></button><button type="button" class="shop-back shop-share" aria-label="Share product"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.39584 4.5H8.35417C5.40789 4.5 3.93475 4.5 3.01946 5.37868C2.10417 6.25736 2.10417 7.67157 2.10417 10.5V14.5C2.10417 17.3284 2.10417 18.7426 3.01946 19.6213C3.93475 20.5 5.40789 20.5 8.35417 20.5H12.5608C15.5071 20.5 16.9802 20.5 17.8955 19.6213C18.4885 19.052 18.6973 18.2579 18.7708 17"/><path d="M16.1667 7V3.85355C16.1667 3.65829 16.3316 3.5 16.535 3.5C16.6326 3.5 16.7263 3.53725 16.7954 3.60355L21.5275 8.14645C21.7634 8.37282 21.8958 8.67986 21.8958 9C21.8958 9.32014 21.7634 9.62718 21.5275 9.85355L16.7954 14.3964C16.7263 14.4628 16.6326 14.5 16.535 14.5C16.3316 14.5 16.1667 14.3417 16.1667 14.1464V11H13.1157C8.875 11 7.3125 14.5 7.3125 14.5V12C7.3125 9.23858 9.64435 7 12.5208 7H16.1667Z"/></svg></button></div>' +
        '<article class="article-card">' +
        g +
        "<h1>" +
        l(i.name) +
        "</h1>" +
        (n(i) ? "" : '<div class="price">' + l(i.priceLabel || (null != i.price ? MP.money(i.price) : "")) + "</div>") +
        r +
        '<div id="bag-action"></div>' +
        (((v = i.details)
          ? String(v)
              .split(/\n{2,}/)
              .filter(function (t) {
                return t.trim();
              })
              .map(function (t) {
                return '<p class="meta pdesc"><span class="stitch">' + l(t).replace(/\n/g, "<br>") + "</span></p>";
              })
              .join("")
          : "") +
          "</article>")),
        window.MPNav && MPNav.refreshTitle && MPNav.refreshTitle(),
        (function (t) {
          var e = t.querySelector(".carousel-track"),
            n = e ? e.children.length : 0;
          if (e && !(n < 2)) {
            var a = 0,
              o = t.querySelectorAll("[data-dot]");
            ((t.querySelector(".prev").onclick = function (t) {
              (t.stopPropagation(), r(a - 1));
            }),
              (t.querySelector(".next").onclick = function (t) {
                (t.stopPropagation(), r(a + 1));
              }),
              o.forEach(function (t) {
                t.onclick = function () {
                  r(+t.dataset.dot);
                };
              }));
            var i = null;
            (e.addEventListener(
              "touchstart",
              function (t) {
                i = t.touches[0].clientX;
              },
              { passive: !0 },
            ),
              e.addEventListener(
                "touchend",
                function (t) {
                  if (null != i) {
                    var e = t.changedTouches[0].clientX - i;
                    (Math.abs(e) > 40 && r(a + (e < 0 ? 1 : -1)), (i = null));
                  }
                },
                { passive: !0 },
              ));
          }
          function r(t) {
            ((a = (t + n) % n),
              (e.style.transform = "translateX(-" + 100 * a + "%)"),
              o.forEach(function (t, e) {
                t.classList.toggle("on", e === a);
              }));
          }
        })(p));
      var y = sk ? sk[0] : i.sizes && i.sizes.length ? i.sizes[0] : "one";
      var pe = p.querySelector(".price");
      sk && pe && (pe.textContent = cad(i.priceBySize[y]));
      function starsArt() {
        var im = sk && p.querySelector(".carousel-track img"),
          st = sk && p.querySelector(".stars-3d .vip-3d-stage");
        im && (im.src = starsImg(y));
        st && st.setAttribute("data-pack", y);
      }
      starsArt();
      if (
        (p.querySelectorAll("[data-size]").forEach(function (t) {
          t.onclick = function () {
            ((y = t.dataset.size),
              p.querySelectorAll("[data-size]").forEach(function (t) {
                t.classList.remove("on");
              }),
              t.classList.add("on"),
              sk && pe && (pe.textContent = cad(i.priceBySize[y])),
              starsArt(),
              B());
          };
        }),
        f)
      ) {
        y = f[0];
        var b = p.querySelector(".price");
        p.querySelectorAll("[data-amt]").forEach(function (t) {
          t.onclick = function () {
            ((y = t.dataset.amt),
              p.querySelectorAll("[data-amt]").forEach(function (t) {
                t.classList.remove("on");
              }),
              t.classList.add("on"),
              b &&
                (b.textContent = MP.money(
                  null != (i.priceBySize || {})[y] ? i.priceBySize[y] : parseFloat(y),
                )),
              B());
          };
        });
      }
      n(i) ? (vipAction(p, i), checkoutStatus().then(function () { if (checkoutOn) applyVipCopy(); })) : B();
      var k = p.querySelector(".shop-share");
      if (
        (k &&
          (k.onclick = function () {
            shareProduct(i);
          }),
        n(i))
      ) {
        var M = p.querySelector(".vip-3d-stage"),
          S = p.querySelector(".vip-3d-hint");
        if (M && ((t = lazy3d("MPVip3D", "js/vip3d.js?v=11", M)), S)) {
          var C = 0,
            E = function () {
              (C && clearTimeout(C),
                (C = setTimeout(function () {
                  S.classList.remove("gone");
                }, 800)));
            };
          (M.addEventListener("pointerdown", function () {
            (C && (clearTimeout(C), (C = 0)), S.classList.add("gone"));
          }),
            window.addEventListener("pointerup", E),
            window.addEventListener("pointercancel", E));
        }
      }
      if (a(i)) {
        var x = p.querySelector(".vip-3d-stage"),
          L = p.querySelector(".vip-3d-hint");
        if (x && ((e = lazy3d("MPMask3D", "js/mask3d.js?v=8", x)), L)) {
          var T = 0,
            z = function () {
              (T && clearTimeout(T),
                (T = setTimeout(function () {
                  L.classList.remove("gone");
                }, 800)));
            };
          (x.addEventListener("pointerdown", function () {
            (T && (clearTimeout(T), (T = 0)), L.classList.add("gone"));
          }),
            window.addEventListener("pointerup", z),
            window.addEventListener("pointercancel", z));
        }
      }
      if (sk) {
        var sx = p.querySelector(".stars-3d .vip-3d-stage"),
          sh = p.querySelector(".stars-3d .vip-3d-hint");
        if (sx && ((t = lazy3d("MPStars3D", "js/stars3d.js?v=17", sx)), sh)) {
          var sT = 0,
            sz = function () {
              (sT && clearTimeout(sT),
                (sT = setTimeout(function () {
                  sh.classList.remove("gone");
                }, 800)));
            };
          (sx.addEventListener("pointerdown", function () {
            (sT && (clearTimeout(sT), (sT = 0)), sh.classList.add("gone"));
          }),
            window.addEventListener("pointerup", sz),
            window.addEventListener("pointercancel", sz));
        }
      }

      var backBtn = p.querySelector("#shop-back");
      if (backBtn) {
        backBtn.addEventListener("click", function (e) {
          e.preventDefault();
          var fromList = __mpShopFromList;
          __mpShopFromList = !1;
          try {
            /* history.back when the previous entry is shop */
            if (fromList && window.history.length > 1) {
              history.back();
              return;
            }
          } catch (err) {}
          if (window.MPNav && MPNav.show) MPNav.show("shop");
          else location.hash = "#shop";
        });
      }
      window.MPNav && MPNav.showProduct(o);
      revealProduct(p,origin);
      if(keyboard){var title=p.querySelector("h1");if(title){title.tabIndex=-1;title.focus({preventScroll:true});}}
    } else
      m().then(function () {
        MP.PRODUCTS[o] ? w(o) : window.MPNav && MPNav.show("shop");
      });
    function B() {
      if (sk) return void starsAction(p, i, function () { return y; });
      P(i, function () {
        return y;
      });
    }
  }
  /* Checkout (dc, Dec 2026): Stripe for everything, in our own sheet (js/pay.js, loaded on first use).
     VIP and Stars buy from their product pages; clothing from the bag once the CD_END countdown ends. */
  var checkoutCfg = null, checkoutOn = false;
  function checkoutStatus() {
    return checkoutCfg || (checkoutCfg = fetch("https://api.misereperdue.com/api/stripe/config", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : { enabled: false }; })
      .then(function (d) { checkoutOn = !!(d && d.enabled === true); if (checkoutOn) applyVipCopy(); return d || { enabled: false }; })
      .catch(function () { checkoutCfg = null; return { enabled: false }; }));
  }
  function applyVipCopy() {
    if (!checkoutOn) return;
    document.querySelectorAll(".product-card.is-vip .meta").forEach(function (el) { el.textContent = cad(4.99) + " every 30 days"; });
    var terms = document.querySelector(".vip-terms"), vip = null;
    if (window.MP && MP.PRODUCTS) {
      Object.keys(MP.PRODUCTS).some(function (id) { var p = MP.PRODUCTS[id]; if (n(p)) { vip = p; return true; } });
    }
    if (terms && vip) terms.outerHTML = vipTerms(vip);
  }
  /* Back from a payment that needed a redirect (bank page): ?paid=stars|vip|order&redirect_status=... */
  function paidReturn() {
    try {
      var u = new URL(location.href), kind = u.searchParams.get("paid");
      if (!kind) return false;
      var ok = u.searchParams.get("redirect_status") !== "failed";
      ["paid", "redirect_status", "payment_intent", "payment_intent_client_secret", "setup_intent", "setup_intent_client_secret"].forEach(function (k) { u.searchParams.delete(k); });
      var q = u.searchParams.toString();
      history.replaceState(null, "", u.pathname + (q ? "?" + q : "") + u.hash);
      if (ok && kind === "order") { try { MP.writeCart([]); } catch (e) {} }
      return ok;
    } catch (_) { return false; }
  }
  /* a bank redirect back to the bag after paying for clothing: empty the bag and say so */
  setTimeout(function () {
    try {
      if (!/[?&]paid=order\b/.test(location.search)) return;
      var ok = paidReturn();
      q();
      window.mpHide && mpHide.toast && mpHide.toast(ok ? "Order confirmed. Your receipt is on its way." : "Payment didn't go through.");
    } catch (e) {}
  }, 0);
  var payLoad = null;
  function withPay() {
    if (window.MPPay) return Promise.resolve(window.MPPay);
    return payLoad || (payLoad = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = typeof MP_PIN === "function" ? MP_PIN("js/pay.js") : "js/pay.js";
      s.async = true;
      s.onload = function () { window.MPPay ? resolve(window.MPPay) : reject(new Error("pay")); };
      s.onerror = function () { s.remove(); reject(new Error("pay")); };
      document.head.appendChild(s);
    }).catch(function (e) { payLoad = null; throw e; }));
  }
  /* Checkout gets ready in the background as soon as a buy button is on screen or the bag is touched (per dc, Dec 3: faster) */
  function warmPay() { withPay().then(function (p) { p.warm && p.warm(); }, function () {}); }
  document.addEventListener("pointerdown", function (e) {
    if (e.target && e.target.closest && e.target.closest("#bag-action, #cart, #cart-btn, #checkout-btn, .vip-buy")) warmPay();
  }, { capture: true, passive: true });
  function openCheckout(btn, product, pack) {
    var box = (btn && btn.closest && btn.closest("#bag-action")) || document.getElementById("bag-action");
    var err = (box && box.querySelector(".vip-err")) || document.getElementById("checkout-err");
    if (!err && box) {
      err = document.createElement("p");
      err.className = "vip-err";
      err.setAttribute("role", "alert");
      box.appendChild(err);
    }
    if (product !== "clothing" && !mpTok()) { window.MPNav && MPNav.show && MPNav.show("journal"); return; }
    if (btn && btn.getAttribute("aria-busy")) return;
    if (btn) btn.setAttribute("aria-busy", "true");
    if (err) err.textContent = "";
    function after() {
      if (product === "vip" && box) vipAction(document, null);
      if (product === "clothing") { q(); B(); }
    }
    withPay().then(function (pay) {
      if (btn) btn.removeAttribute("aria-busy");
      if (product === "vip") pay.vip(after);
      else if (product === "stars") pay.stars(pack, after);
      else pay.clothing(after);
    }, function () {
      if (btn) btn.removeAttribute("aria-busy");
      if (err) err.textContent = "Couldn't open checkout. Check your connection and try again.";
    });
  }
  function starsAction(p, i, pack) {
    var box = p.querySelector("#bag-action");
    if (!box) return;
    checkoutStatus().then(function (cfg) {
      if (!box.isConnected) return;
      if (!cfg || !cfg.enabled) {
        box.innerHTML = '<p class="vip-err" role="alert">Stars checkout isn\'t available right now.</p>';
        return;
      }
      if (!mpTok()) {
        box.innerHTML = '<button class="btn accent vip-buy" type="button">Sign in to buy Stars</button>';
        box.querySelector("button").onclick = function () { y("journal"); };
        return;
      }
      var done = paidReturn();
      box.innerHTML = (done ? '<div class="vip-status"><p class="vip-status-h">You\u2019re all set</p><p class="vip-status-s">Your Stars will appear on your account shortly.</p></div>' : "") +
        '<button class="btn accent vip-buy" id="stars-buy" type="button">Purchase Stars</button><p class="vip-err" role="alert"></p>';
      warmPay();
      box.querySelector("#stars-buy").onclick = function () {
        var n = parseInt(String(pack()).replace(/,/g, ""), 10);
        if (!n) return;
        window.haptic && window.haptic(12);
        openCheckout(this, "stars", n);
      };
    });
  }
  function starsSizes(i) {
    return i.sizes.filter(function (s) { return null != (i.priceBySize || {})[s]; }).sort(function (a, b) {
      return parseFloat(String(a).replace(/,/g, "")) - parseFloat(String(b).replace(/,/g, ""));
    });
  }
  /* VIP terms: a flat CA$4.99 every 30 days (Stripe). */
  function vipTerms(i) {
    function ico(d) {
      return '<span class="vt-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg></span>";
    }
    function row(d, h, t) {
      return '<li>' + ico(d) + '<span><b>' + h + "</b><small>" + t + "</small></span></li>";
    }
    return '<div class="vip-terms">' +
      '<div class="vt-price"><div class="vt-step"><span class="vt-amt">' + cad(4.99) + '</span><span class="vt-when">every 30 days</span></div></div>' +
      "<ul>" +
      row('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4h-4"/>', "Renews every 30 days", "CA$4.99, charged automatically until you cancel.") +
      row('<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6"/><path d="M9 9l6 6"/>', "Cancel anytime", "From your profile settings. VIP stays on until the end of the period you paid for.") +
      (mpTok() ? "" : row('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>', "Linked to your account", "Sign in first so VIP lands on your Mis\u00e8re profile.")) +
      "</ul></div>";
  }
  function vipAction(p, i) {
    var box = p.querySelector("#bag-action");
    if (!box) return;
    var tok = mpTok();
    function btn(label) {
      box.innerHTML = '<button class="btn accent vip-buy" id="vip-buy" type="button">' + label + '</button><p class="vip-err" id="vip-err" role="alert"></p>';
      return box.querySelector("#vip-buy");
    }
    if (!tok) {
      btn("Sign in to upgrade").onclick = function () { y("journal"); };
      return;
    }
    box.innerHTML = '<button class="btn accent vip-buy" type="button" disabled><span class="btn-spin"></span></button>';
    var H = { Authorization: "Bearer " + tok };
    fetch("https://api.misereperdue.com/api/vip", { headers: H })
      .then(function (r) {
        if (r.ok) return r.json();
        if (401 === r.status) return { signedOut: !0 };
        throw new Error("VIP status unavailable");
      })
      .catch(function () { return { unavailable: true }; })
      .then(function (v) {
        if (!box.isConnected) return;
        if (v.unavailable) { var retry = btn("Check VIP status again"); retry.onclick = function () { vipAction(p, i); }; return; }
        if (v.signedOut) return void (btn("Sign in to upgrade").onclick = function () { y("journal"); });
        var returned = paidReturn();
        if (v.vip) {
          var when = v.paidThrough ? new Date(v.paidThrough).toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" }) : "";
          box.innerHTML = '<div class="vip-status"><p class="vip-status-h">You\u2019re already subscribed</p><p class="vip-status-s">' +
            (v.cancelled && when ? "Cancelled \u00b7 VIP ends " + l(when) : "Thank you for your contribution!") + "</p>" +
            ("subscription" === v.source && v.cancelled && v.provider === "stripe"
              ? '<button class="btn vip-manage" type="button" id="vip-resume">Keep VIP</button><p class="vip-err" role="alert"></p>'
              : "") + "</div>";
          var resume = box.querySelector("#vip-resume");
          if (resume) resume.onclick = function () {
            if (resume.disabled) return;
            resume.disabled = true;
            fetch("https://api.misereperdue.com/api/stripe/vip/resume", { method: "POST", headers: H })
              .then(function (r) { return r.json(); })
              .then(function (d) { if (d && d.ok) vipAction(p, i); else { resume.disabled = false; box.querySelector(".vip-err").textContent = (d && d.error) || "Couldn't keep VIP. Please try again."; } })
              .catch(function () { resume.disabled = false; });
          };
          return;
        }
        if (returned && !v.vip) {
          box.innerHTML = '<div class="vip-status"><p class="vip-status-h">You\u2019re all set</p><p class="vip-status-s">Your VIP will appear on your account shortly.</p></div>' +
            '<button class="btn accent vip-buy" id="vip-buy" type="button">Purchase VIP</button><p class="vip-err" id="vip-err" role="alert"></p>';
          box.querySelector("#vip-buy").onclick = function () { openCheckout(this, "vip"); };
          return;
        }
        var b = btn("Purchase VIP");
        b.onclick = function () { openCheckout(b, "vip"); };
        warmPay();
      });
  }
  async function S() {
    var t = document.getElementById("checkout-btn"),
      e = document.getElementById("checkout-err");
    if (checkoutLocked()) {
      checkoutGate();
      /* "Purchase on 09/11/2027" (per dc, Dec 8): the drop date in Toronto time */
      var dp = new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", month: "2-digit", day: "2-digit", year: "numeric" }).formatToParts(new Date(CD_END)).reduce(function (o, x) { o[x.type] = x.value; return o; }, {});
      var soon = "Purchase on " + dp.month + "/" + dp.day + "/" + dp.year;
      try { window.mpHide && mpHide.toast ? mpHide.toast(soon) : alert(soon); } catch (_) {}
      return;
    }
    var vipCart = MP.readCart().filter(function (entry) { return n(MP.PRODUCTS[entry.id]); });
    if (vipCart.length) {
      if (t && (t.disabled || t.getAttribute("aria-busy"))) return;
      if (t) { t.disabled = true; t.setAttribute("aria-busy", "true"); }
      try {
        var vipResponse = await fetch("https://api.misereperdue.com/api/vip", {headers:{Authorization:"Bearer "+mpTok()}, signal:AbortSignal.timeout(10000)});
        if (!vipResponse.ok) throw new Error("Sign in and check your connection before buying VIP.");
        var vipState = await vipResponse.json();
        if (vipState.vip || vipState.status === "active") throw new Error("You already have VIP. Manage your subscription from your profile.");
        if (MP.readCart().length !== 1) throw new Error("Please check out with VIP separately. Your other items will stay in your bag.");
        if (t) { t.disabled = false; t.removeAttribute("aria-busy"); }
        openCheckout(t, "vip");
        return;
      } catch (error) {
        if (e) e.textContent = error.message || "VIP checkout is unavailable.";
        if (t) { t.disabled = false; t.removeAttribute("aria-busy"); }
        return;
      }
    }
    openCheckout(t, "clothing");
  }
  var C = null,
    E = !1,
    x = !1,
    L = 0;
  function T(t, e, n) {
    return (
      '<div class="trow' +
      (n ? " grand" : "") +
      '"><span>' +
      t +
      "</span><span>" +
      e +
      "</span></div>"
    );
  }
  function z(t) {
    var e = document.getElementById("cart-total");
    if (e)
      if (((L = t), t)) {
        var a,
          o = T("Subtotal", MP.money(t));
        if (x)
          if (C) {
            var i = C.code,
              r = l(C.name),
              c = "CA" === i ? Math.round(0.13 * t) : 0,
              s = T("CA" === i ? "HST (est.)" : "Taxes", MP.money(c));
            if (
              ((a = !1),
              MP.readCart().forEach(function (t) {
                var e = MP.PRODUCTS[t.id];
                (e && n(e)) || (a = !0);
              }),
              a)
            )
              if ("CA" === i) {
                var u = t >= 75 ? 0 : 12;
                ((o += T("Shipping to " + r + " (Standard)", u ? MP.money(u) : "Free")),
                  (o += s),
                  (o += T("Total", MP.money(t + u + c), !0)),
                  (o +=
                    '<div class="tnote">' +
                    (u ? "Free Standard shipping on orders $75+. " : "") +
                    "Express ($20) available at checkout. Final taxes calculated at checkout.</div>"));
              } else
                ((o += T("Shipping", "Canada only")),
                  (o += s),
                  (o += T("Total", MP.money(t), !0)),
                  (o +=
                    '<div class="tnote">Physical items currently ship within Canada only.</div>'));
            else
              ((o += T("Shipping", "—")),
                (o += s),
                (o += T("Total", MP.money(t + c), !0)),
                (o += '<div class="tnote">Digital items — nothing to ship.</div>'));
          } else
            ((o += T("Shipping", "At checkout") + T("Taxes", "At checkout")),
              (o += T("Total", MP.money(t), !0)),
              (o += '<div class="tnote">Shipping &amp; taxes calculated at checkout.</div>'));
        else
          ((o += T("Shipping", "…") + T("Taxes", "…")),
            (o += T("Total", MP.money(t), !0)),
            (o += '<div class="tnote">Estimating shipping &amp; taxes…</div>'));
        ((e.innerHTML = o), cartBarTotal(), cartNotes(e),
          (function () {
            if (!E) {
              E = !0;
              try {
                var t = new AbortController(),
                  e = setTimeout(function () {
                    t.abort();
                  }, 6e3);
                fetch("/api/geo", { signal: t.signal }) // country from Cloudflare (functions/api/geo.js), no third party
                  .then(function (t) {
                    return t.ok ? t.json() : null;
                  })
                  .then(function (t) {
                    (clearTimeout(e),
                      t &&
                        t.country_code &&
                        (C = { code: t.country_code, name: countryName(t.country_code) }),
                      n());
                  })
                  .catch(function () {
                    (clearTimeout(e), n());
                  });
              } catch (t) {
                n();
              }
            }
            function n() {
              ((x = !0), z(L));
            }
          })());
      } else e.innerHTML = "";
  }
  function B() {
    cartTitle();
    var t = document.getElementById("cart-lines"),
      e = document.getElementById("cart-total");
    if (t) {
      var n = MP.readCart();
      // A direct visit to the bag may precede the first catalog load.
      /* once the catalog is in, the bag is drawn again with the real photos (dc, Dec 6: it kept the emoji placeholder);
         tried once per visit, so an item that is no longer sold can't reload it in a loop */
      if (n.length && n.some(function (line) { return !MP.PRODUCTS[line.id]; }) && !cartCatalogLoading && !cartCatalogTried) {
        cartCatalogTried = true;
        cartCatalogLoading = m().then(function () { checkoutGate(); B(); }).finally(function () { cartCatalogLoading = null; });
      }
      if (!n.length) {
        var ob = document.getElementById("checkout-btn"), orow = document.getElementById("checkout-row");
        ob && (ob.style.display = "none");
        orow && (orow.style.display = "none");
        t._sig = "";
        return ((t.innerHTML = '<p class="empty">Bag is empty.</p>'), void z(0));
      }
      var a = 0;
      /* same items, only a count changed (+/−): update the numbers in place instead of rebuilding the bag, so the
         photos don't blank out and flash back on every tap (per dc, Dec 4) */
      var sig = n.map(function (x) { return x.key + (MP.PRODUCTS[x.id] ? "" : "?"); }).join("\n"), cards = t.querySelectorAll(".cg-card");
      if (t._sig === sig && cards.length === n.length) {
        n.forEach(function (x, k) {
          var p = MP.PRODUCTS[x.id], u = p && p.priceBySize && x.size && null != p.priceBySize[x.size] ? p.priceBySize[x.size] : x.price, qn = parseInt(x.qty, 10) || 0;
          a += u * qn;
          var sp = cards[k].querySelector(".qty span"), pr = cards[k].querySelector(".cg-pr");
          if (sp && sp.textContent !== String(qn)) { sp.classList.remove("qfx-roll", "is-up", "is-down"); sp.textContent = qn; }
          if (pr) pr.textContent = MP.money(u * qn);
        });
        e && z(a);
        checkoutGate();
        return;
      }
      t._sig = sig;
      ((t.innerHTML = n
        .map(function (t) {
          var e = MP.PRODUCTS[t.id],
            n =
              e && e.priceBySize && t.size && null != e.priceBySize[t.size]
                ? e.priceBySize[t.size]
                : t.price,
            o = parseInt(t.qty, 10) || 0;
          a += n * o;
          var i = t.size && "one" !== t.size ? '<div class="meta">' + l(t.size) + "</div>" : "";
          /* Gallery bag (dc, Dec 3, pick 2): each item is a card in a row you swipe through */
          return (
            '<div class="cg-card"><div class="cg-art">' + lineArt(e, t) +
            '<button type="button" class="cg-del" data-del="' + l(t.key) + '" aria-label="Remove ' + l(t.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>' +
            '<div class="cg-info"><div class="cg-txt"><strong>' + l(t.name) + "</strong>" + i + '<div class="cg-pr">' + MP.money(n * o) + '</div></div>' +
            '<div class="qty"><button type="button" data-dec="' + l(t.key) + '" aria-label="Decrease">−</button><span>' + o +
            '</span><button type="button" data-inc="' + l(t.key) + '" aria-label="Increase">+</button></div></div></div>'
          );
        })
        .join("")),
        (t.innerHTML = '<div class="cg-rail">' + t.innerHTML + "</div>" + (n.length > 1 ? '<div class="cg-dots" aria-hidden="true">' + n.map(function (x, k) { return "<i" + (k ? "" : ' class="on"') + "></i>"; }).join("") + "</div>" : "")),
        cartRail(t),
        e && z(a),
        t.querySelectorAll("[data-inc]").forEach(function (t) {
          t.onclick = function () {
            var e = MP.readCart().find(function (e) {
              return e.key === t.dataset.inc;
            });
            var was = e ? e.qty : 0;
            (e && MP.setQty(e.key, e.qty + 1), q(), B());
            e && qtyFx(e.key, was, 1);
          };
        }),
        t.querySelectorAll("[data-dec]").forEach(function (t) {
          t.onclick = function () {
            var e = MP.readCart().find(function (e) {
              return e.key === t.dataset.dec;
            });
            var was = e ? e.qty : 0;
            (e && MP.setQty(e.key, e.qty - 1), q(), B());
            e && qtyFx(e.key, was, -1);
          };
        }),
        t.querySelectorAll("[data-del]").forEach(function (t) {
          t.onclick = function () {
            (MP.removeItem(t.dataset.del), q(), B());
          };
        }));
      var o = document.getElementById("checkout-btn"),
        i = document.getElementById("checkout-row");
      if (o) {
        var r = !!n.length;
        ((o.style.display = r ? "" : "none"),
          i && (i.style.display = r ? "" : "none"),
          (o.onclick = S),
          checkoutGate());
      }
    }
  }
  /* +/− in the bag (per dc, Dec 4): the old count rolls away as the new one rolls in, the price and card give a soft pop */
  function qtyFx(key, was, dir) {
    var b = [].filter.call(document.querySelectorAll("#cart-lines [data-inc]"), function (x) { return x.dataset.inc === key; })[0];
    if (!b) return;
    var card = b.closest(".cg-card"), num = b.parentNode.querySelector("span"), pr = card && card.querySelector(".cg-pr");
    var tap = b.parentNode.querySelector(dir > 0 ? "[data-inc]" : "[data-dec]");
    function play(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); el.addEventListener("animationend", function f(ev) { if (ev.target !== el) return; el.classList.remove(cls); el.removeEventListener("animationend", f); }); }
    if (num && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      var now = String(was + dir);
      num.classList.add("qfx-roll", dir > 0 ? "is-up" : "is-down");
      num.innerHTML = '<i class="qfx-old" aria-hidden="true">' + was + '</i><i class="qfx-new">' + now + "</i>";
      setTimeout(function () { if (num.isConnected) { num.classList.remove("qfx-roll", "is-up", "is-down"); num.textContent = now; } }, 420);
    }
    play(tap, "qfx-tap");
    play(pr, "qfx-pop");
    play(card, "qfx-card");
    play(document.getElementById("cg-total"), "qfx-pop");
  }
  /* the dots follow the card in view; the payment badges move under the totals and the bar shows the total */
  function cartRail(box) {
    var rail = box.querySelector(".cg-rail"), dots = box.querySelectorAll(".cg-dots i");
    /* changing a quantity redraws the bag; it keeps its place in the row */
    if (rail) { rail.scrollLeft = box._sl || 0; rail.addEventListener("scroll", function () { box._sl = rail.scrollLeft; }, { passive: true }); }
    if (rail && dots.length) rail.addEventListener("scroll", function () {
      var w = rail.firstElementChild ? rail.firstElementChild.offsetWidth + 12 : 1, k = Math.round(rail.scrollLeft / w);
      if (rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4) k = dots.length - 1;
      dots.forEach(function (d, j) { d.classList.toggle("on", j === k); });
    }, { passive: true });
    var badges = document.querySelector("#checkout-row .pay-badges"), tot = document.getElementById("cart-total");
    if (badges && tot) tot.insertAdjacentElement("afterend", badges);
    var row = document.getElementById("checkout-row");
    if (row && !document.getElementById("cg-total")) row.insertAdjacentHTML("afterbegin", '<div class="cg-tot"><small>Total <span class="cg-cur" role="img" aria-label="Canadian dollars"></span></small><b id="cg-total"></b></div>');
    /* prices are in Canadian dollars: the Canadian flag, waving like the others (per dc, Dec 8) */
    var cur = row && row.querySelector(".cg-cur");
    if (cur && window.MPWaveFlag) window.MPWaveFlag(cur, "CA", 24, 20);
  }
  /* Gallery bag (dc, Dec 3): shipping and tax read as two note cards; the rows stay hidden for the total bar */
  function cartNotes(box) {
    var rows = [].slice.call(box.querySelectorAll(".trow")), note = box.querySelector(".tnote"), ship = null, tax = null;
    rows.forEach(function (r) {
      var k = r.firstChild.textContent;
      if (/^Shipping/.test(k)) ship = r; else if (/^(HST|Taxes)/.test(k)) tax = r;
    });
    if (!ship && !tax) return;
    var IC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    var truck = IC + '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17.5" cy="17.5" r="1.6"/></svg>';
    /* tax: a receipt with a percent sign (per dc, Dec 4; was a price tag) */
    var tag = IC + '<path d="M6 3h12v18l-2.25-1.5L13.5 21 12 20l-1.5 1-2.25-1.5L6 21z"/><path d="m9.5 14.5 5-5"/><circle cx="9.75" cy="9.75" r=".9" fill="currentColor" stroke="none"/><circle cx="14.25" cy="14.25" r=".9" fill="currentColor" stroke="none"/></svg>';
    function card(cls, ic, t, sub) { return '<div class="cg-note ' + cls + '"><span class="cg-note-ic">' + ic + '</span><div class="cg-note-tx"><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div></div>'; }
    var sv = ship ? ship.lastChild.textContent : "", sk = ship ? ship.firstChild.textContent : "";
    var st = sv === "Free" ? "Free shipping to Canada" : sv === "Canada only" ? "Ships within Canada only" : sv === "\u2014" ? "Nothing to ship" : sv === "At checkout" ? "Shipping calculated at checkout" : sv === "\u2026" ? "Estimating shipping\u2026" : /^Shipping to /.test(sk) ? "Shipping to Canada " + sv : sk + " " + sv;
    var ss = note ? note.textContent.replace(/\s*Final taxes calculated at checkout\.?/, "").replace(/Shipping & taxes calculated at checkout\.?|Estimating shipping & taxes\u2026/, "").trim() : "";
    var tv = tax ? tax.lastChild.textContent : "", tk = tax ? tax.firstChild.textContent : "Taxes";
    var tt = tv === "At checkout" ? "Taxes calculated at checkout" : tv === "\u2026" ? "Estimating taxes\u2026" : tk + " " + tv;
    box.classList.add("cg-notes");
    box.insertAdjacentHTML("beforeend", card("is-ship", truck, st, ss) + card("is-tax", tag, tt, tv === "At checkout" || tv === "\u2026" ? "" : "Final taxes at checkout"));
    /* the buyer's own flag waves at the end of the shipping card (per dc, Dec 8) */
    var shipTx = box.querySelector(".cg-note.is-ship .cg-note-tx b");
    if (shipTx) bagGeo().then(function (cc) {
      if (!cc || !shipTx.isConnected || shipTx.querySelector(".cg-flag")) return;
      var fl = document.createElement("span"); fl.className = "cg-flag"; fl.setAttribute("role", "img"); fl.setAttribute("aria-label", cc);
      shipTx.appendChild(fl); window.MPWaveFlag(fl, cc, 28, 22);
    });
  }
  function cartBarTotal() {
    var g = document.querySelector("#cart-total .trow.grand span:last-child"), b = document.getElementById("cg-total");
    if (b) b.textContent = g ? g.textContent : "";
  }
  /* Bag title (per dc): "x items in your cart", kept current wherever the bag renders or changes */
  // "CA" -> "Canada" (falls back to the code)
  function countryName(cc) {
    try { return (Intl.DisplayNames && new Intl.DisplayNames(["en"], { type: "region" }).of(cc)) || cc; } catch (e) { return cc; }
  }
  function cartTitle() {
    var ttl = document.querySelector("#cart .mp-page-title");
    if (ttl) {
      /* Gallery bag (dc, Dec 3): "Your bag" with the count under it */
      var cn = MP.cartCount(), sub = document.getElementById("cart-sub");
      ttl.textContent = "Your bag";
      if (!sub) { sub = document.createElement("p"); sub.id = "cart-sub"; sub.className = "cg-sub"; ttl.insertAdjacentElement("afterend", sub); }
      sub.textContent = cn ? cn + (cn === 1 ? " item" : " items") : "";
    }
  }
  function q() {
    cartTitle();
    var t = MP.cartCount(),
      e = document.getElementById("cart-btn"),
      n = document.getElementById("cart-badge");
    e &&
      n &&
      (e.classList.toggle("hidden", 0 === t),
      n.classList.toggle("hidden", 0 === t),
      (n.textContent = t > 99 ? "99+" : String(t)),
      window.MPNav && (MPNav.refreshSeg(), MPNav.refreshPostBtn()));
  }
  if (window.matchMedia) {
    var I = matchMedia("(prefers-color-scheme: dark)"),
      j = function () {
        ((b = ""), k(), B());
        var t = document.getElementById("product");
        t && t.classList.contains("on") && window.MPNav && MPNav.reopen && MPNav.reopen();
      };
    I.addEventListener ? I.addEventListener("change", j) : I.addListener && I.addListener(j);
  }
  /* Product pages: content scrolls UNDER the sky like Chat/Globe (per dc). Back rests just
     under the nav, above the sky, and fades out as it scrolls up into the header band. */
  (function () {
    var fr = 0;
    function fadeBack() {
      fr = 0;
      var head = document.querySelector("#product.on .shop-product-head");
      if (!head) return;
      var rest = parseFloat(getComputedStyle(document.body).paddingTop) || 93,
        o = Math.max(0, Math.min(1, (head.getBoundingClientRect().top - (rest - 30)) / 30));
      head.style.opacity = o >= 1 ? "" : o.toFixed(3);
      head.style.pointerEvents = o < 0.5 ? "none" : "";
    }
    addEventListener("scroll", function () { fr || (fr = requestAnimationFrame(fadeBack)); }, { passive: true });
  })();
  function refreshInPlace() {
    var shop = document.getElementById("shop");
    var product = document.getElementById("product");
    var onShop = shop && shop.classList.contains("on");
    var onProduct = product && product.classList.contains("on");
    var cart = document.getElementById("cart"), onCart = cart && cart.classList.contains("on");
    /* Bag (per dc): refetch the catalog the same way (prices, stock), then redraw the bag lines from it */
    if (onCart) { var pc = k(); return Promise.resolve(pc).then(function () { B(); }, function () { B(); }); }
    if ((!onShop && !onProduct) || !document.getElementById("shop-grid")) return null;
    /* Keep the current signature so n() only rebuilds the grid (and remounts
       the Globe / 3D canvases) when the catalog actually changed. */
    return k();
  }
  return { mountDecorativeGlobe:function(cv,compact){return mountGlobe(cv,{decorative:true,compact:!!compact});}, renderShop: k, openProduct: w, renderCartPanel: B, updateCartBadge: q, refreshInPlace: refreshInPlace };
})();
