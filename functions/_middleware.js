// Per-request CSP nonce for HTML pages.
// Our own pages have no inline scripts at all (script-src has no 'unsafe-inline').
// The nonce exists only so Cloudflare's injected Bot Fight Mode / JavaScript
// Detections snippet can run: Cloudflare reads the nonce from this header and
// adds it to the scripts it injects. Keep CSP in sync with _headers (fallback).
const CSP = "default-src 'self'; script-src 'self' https://js.stripe.com https://*.js.stripe.com https://challenges.cloudflare.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://api.stripe.com https://merchant-ui-api.stripe.com https://r.stripe.com https://m.stripe.network https://q.stripe.com https://api.klipy.com https://*.mzstatic.com https://itunes.apple.com https://musicbrainz.org https://api.misereperdue.com wss://api.misereperdue.com https://cloudflareinsights.com; frame-src 'self' https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com https://challenges.cloudflare.com https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com https://w.soundcloud.com https://player.vimeo.com https://embed.music.apple.com; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests";


// /shop, /globe and /chat (per dc): people get the app on that tab; search engines and link previewers
// get the plain page built for them (same title, description and share tags either way).
const APP_PAGES = { "/shop": 1, "/globe": 1, "/chat": 1 };
const BOTS = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|meta-externalagent|facebookcatalog|embedly|whatsapp|telegram|discord|slack|linkedin|pinterest|snapchat|skype|vkshare|quora|reddit|applebot|google-|googleother|bingpreview|tumblr|iframely|mastodon|bluesky|lighthouse|pagespeed|curl\/|wget|python-|go-http|preview/i;
const SEO_TAGS = /<title>[\s\S]*?<\/title>|<meta (?:name="description"|name="twitter:[^"]+"|property="og:[^"]+")[^>]*>|<link rel="canonical"[^>]*>/g;

async function appPage(request, env, next) {
  const page = await next();
  if (!page.ok || !(page.headers.get("content-type") || "").includes("text/html")) return page;
  const tags = ((await page.text()).match(SEO_TAGS) || []).join("\n");
  const app = await env.ASSETS.fetch(new Request(new URL("/", request.url), request));
  const out = new HTMLRewriter()
    .on('title, meta[name="description"], link[rel="canonical"], meta[property^="og:"], meta[name^="twitter:"]', { element(el) { el.remove(); } })
    .on("head", { element(el) { el.append(tags, { html: true }); } })
    .transform(app);
  const headers = new Headers(out.headers);
  headers.set("Vary", "User-Agent");
  return new Response(out.body, { status: 200, headers });
}

export async function onRequest({ request, next, env }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  // Separate release flags keep preview and production independent and
  // allow the beta to be turned off without changing ordinary chat.
  const preview = env.MP_PRIVATE_CHAT_PREVIEW === "1" && !!env.PRIVATE_BETA && url.hostname.endsWith(".pages.dev");
  const productionBeta = env.MP_PRIVATE_CHAT_BETA === "1" && !!env.PRIVATE_BETA && url.hostname === "misereperdue.com";
  const groupPreview = preview && env.MP_PRIVATE_GROUP_PREVIEW === "1" && !!env.PRIVATE_GROUP_PREVIEW_WORKER;
  const groupBeta = productionBeta && env.MP_PRIVATE_GROUP_BETA === "1" && !!env.PRIVATE_GROUP_WORKER;
  if (path === "/chat-private-frame" || path === "/chat-private-frame.html") {
    const destination=request.headers.get("sec-fetch-dest");
    if(!(preview||productionBeta) || request.method!=="GET" || (destination && destination!=="iframe"))return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
    const response=await next(), headers=new Headers(response.headers);
    headers.set("Cache-Control","private, no-store");
    headers.set("X-Robots-Tag","noindex, nofollow");
    headers.set("X-Frame-Options","SAMEORIGIN");
    headers.set("Content-Security-Policy","default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self' https://api.misereperdue.com; base-uri 'none'; frame-ancestors 'self'; form-action 'none'");
    return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }
  if (/^\/private(?:\.html)?\/*$/.test(path)) {
    return new Response(null, {status:410,headers:{"Cache-Control":"no-store"}});
  }
  // home.html is the plain home page for search engines; it only exists at /, never as /home
  if (path === "/home") return Response.redirect(new URL("/", request.url).toString(), 301);
  const bot = BOTS.test(request.headers.get("user-agent") || "");
  const human = request.method === "GET" && APP_PAGES[path] && !bot;
  // per dc: Google ranked /info above the home page because the app's home HTML has ~19 words;
  // search engines and link previewers get a real home page (same <head>), people keep the app
  const homeForBots = request.method === "GET" && path === "/" && bot;
  let res = human ? await appPage(request, env, next)
    : homeForBots ? await env.ASSETS.fetch(new Request(new URL("/home", request.url), request))
    : await next();
  const type = res.headers.get("content-type") || "";
  if (!type.includes("text/html")) return res;
  if((preview||productionBeta) && (path==="/" || human))res=new HTMLRewriter().on("html",{element(el){el.setAttribute("data-private-chat-preview","1");if(env.MP_PRIVATE_DIRECT_INVITES_OFF==="1")el.setAttribute("data-private-direct-invites-off","1");if(groupPreview||groupBeta)el.setAttribute("data-private-group-preview","1");if((preview&&groupPreview&&env.MP_PRIVATE_GROUP_AUTO_PREVIEW==="1")||(productionBeta&&groupBeta&&env.MP_PRIVATE_GROUP_AUTO_BETA==="1"))el.setAttribute("data-private-group-auto","1");if((preview&&groupPreview&&env.MP_PRIVATE_DIRECT_AUTO_PREVIEW==="1")||(productionBeta&&groupBeta&&env.MP_PRIVATE_DIRECT_AUTO_BETA==="1"))el.setAttribute("data-private-direct-auto","1");if((preview&&env.MP_PRIVATE_MIXED_PREVIEW==="1")||(productionBeta&&env.MP_PRIVATE_MIXED_BETA==="1"))el.setAttribute("data-private-mixed-preview","1");}}).transform(res);
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = btoa(String.fromCharCode(...bytes));
  const headers = new Headers(res.headers);
  if (APP_PAGES[path] || path === "/") headers.set("Vary", "User-Agent");
  headers.set("Content-Security-Policy", CSP.replace("script-src 'self'", "script-src 'self' 'nonce-" + nonce + "'"));
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
