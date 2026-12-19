// /globe/<post id>: the share link for a Globe post (per dc).
// People are sent straight into the app on that post (/#globe/<id>). Search engines and link
// previewers get a small page built from the post itself: "Misère Perdue · …" as the title, the post
// text as the description, the post's image (or the author's avatar when it has none) as the
// preview image, plus the dates, author, Stars, replies and views.
import { unavailable } from "../../lib/globe-discovery.mjs";

const SITE = "https://misereperdue.com";
const API = "https://api.misereperdue.com";
const DEFAULT_IMG = [SITE + "/img/og/default.jpg?v=1", 1200, 630];
const BOTS = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|meta-externalagent|facebookcatalog|embedly|whatsapp|telegram|discord|slack|linkedin|pinterest|snapchat|skype|vkshare|quora|reddit|applebot|google-|googleother|bingpreview|tumblr|iframely|mastodon|bluesky|lighthouse|pagespeed|curl\/|wget|python-|go-http|preview/i;

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = (t) => { try { return new Date(t).toISOString(); } catch (e) { return ""; } };
const day = (t) => { try { return new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }); } catch (e) { return ""; } };
const oneLine = (s) => String(s || "").replace(/\s+/g, " ").trim();
function clip(s, n) {
  s = oneLine(s);
  if (s.length <= n) return s;
  return s.slice(0, n - 1).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + "…";
}
function avatarImg(info) {
  return info && info.hasAvatarImg && info.username
    ? API + "/api/avatarimg/" + encodeURIComponent(info.username) + "?v=" + (parseInt(info.avatarV, 10) || 0) : "";
}
// [url, width, height, isPostImage]: the post's photo, then its GIF, music artwork or link preview,
// then the author's avatar, then the site's default card
export function pickImage(p) {
  if (p.media && p.media[0]) return [API + "/api/media/" + encodeURIComponent(p.media[0]), 0, 0, true];
  if (p.gif && !/\.mp4(?:#|$)/i.test(p.gif)) {
    const m = /#w=(\d+)&h=(\d+)/.exec(p.gif);
    return [p.gif.replace(/#.*$/, ""), m ? +m[1] : 0, m ? +m[2] : 0, true];
  }
  if (p.music && p.music.art) return [p.music.art, 0, 0, true];
  if (p.embed && /^https:\/\//.test(p.embed.thumb || "")) return [p.embed.thumb, 0, 0, true];
  const av = avatarImg(p.authorInfo);
  if (av) return [av, 0, 0, false];
  return DEFAULT_IMG.concat(false);
}
function describe(p) {
  let d = oneLine(p.text);
  if (!d && p.poll && p.poll.options) d = "Poll: " + p.poll.options.join(" · ");
  if (!d && p.music && p.music.title) d = p.music.title + (p.music.artist ? " by " + p.music.artist : "");
  if (!d && p.embed && p.embed.title) d = p.embed.title;
  if (!d && (p.media || []).length) d = "A photo from @" + p.author + ".";
  if (!d && p.gif) d = "A GIF from @" + p.author + ".";
  return clip(d || "A post by @" + p.author + " on Misery Globe.", 200);
}
function pageTitle(p) {
  const head = clip(oneLine(p.text) || describe(p), 40) || "Globe";
  return "Misère Perdue · " + head;
}

export function renderPost(p) {
  const url = SITE + "/globe/" + encodeURIComponent(p.id);
  const desc = describe(p);
  const title = pageTitle(p);
  const [img, w, h, postImg] = pickImage(p);
  const replies = (p.replies || []).slice(0, 50);
  const last = replies.reduce((t, r) => Math.max(t, r.createdAt || 0), p.createdAt || 0);
  const imgAlt = postImg ? "Image from @" + p.author + "'s post on Misery Globe" : "@" + p.author + " on Misery Globe";
  const stat = (type, n) => ({ "@type": "InteractionCounter", interactionType: "https://schema.org/" + type, userInteractionCount: n || 0 });
  const ld = [{
    "@context": "https://schema.org", "@type": "DiscussionForumPosting", "@id": url, url, mainEntityOfPage: url,
    headline: clip(p.text || desc, 110), text: p.text || desc, ...(postImg ? { image: img } : {}),
    datePublished: iso(p.createdAt), dateModified: iso(last),
    author: { "@type": "Person", name: p.author, alternateName: "@" + p.author, ...(avatarImg(p.authorInfo) ? { image: avatarImg(p.authorInfo) } : {}) },
    keywords: (p.tags || []).join(", ") || undefined,
    isPartOf: { "@type": "WebPage", name: "Misery Globe", url: SITE + "/globe" },
    publisher: { "@id": SITE + "/#org" },
    interactionStatistic: [stat("LikeAction", p.stars), stat("CommentAction", p.replyCount), stat("ViewAction", p.views)],
    commentCount: p.replyCount || 0,
    comment: replies.filter((r) => r.text).slice(0, 20).map((r) => ({
      "@type": "Comment", text: r.text, datePublished: iso(r.createdAt),
      author: { "@type": "Person", name: r.author },
      interactionStatistic: stat("LikeAction", r.stars),
    })),
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Globe", item: SITE + "/globe" },
      { "@type": "ListItem", position: 3, name: "@" + p.author, item: url }],
  }];
  const json = JSON.stringify(ld).replace(/</g, "\\u003c");
  const para = (t) => esc(t).replace(/\n/g, "<br>");
  const tags = (p.tags || []).map((t) => '<a href="/#globe/tag/' + esc(encodeURIComponent(t)) + '">#' + esc(t) + "</a>").join(" ");
  const media = postImg ? '<p><img src="' + esc(img) + '" alt="' + esc(imgAlt) + '" style="max-width:100%;height:auto;border-radius:14px" loading="lazy"></p>' : "";
  const musicText = p.music && p.music.title ? esc(p.music.title) + (p.music.artist ? " &middot; " + esc(p.music.artist) : "") : "";
  // only https song links become links (a stored javascript:/data: URL renders as plain text)
  const music = musicText ? "<p>&#9835; " + (/^https:\/\//i.test(p.music.url || "") ? '<a href="' + esc(p.music.url) + '" rel="nofollow noopener">' + musicText + "</a>" : musicText) + "</p>" : "";
  const poll = p.poll && p.poll.options ? "<ul>" + p.poll.options.map((o, i) => "<li>" + esc(o) + " (" + ((p.poll.counts || [])[i] || 0) + ")</li>").join("") + "</ul>" : "";
  const rs = replies.map((r) => '<li><p><strong>@' + esc(r.author) + '</strong> <time datetime="' + iso(r.createdAt) + '">' + day(r.createdAt) + "</time></p>" + (r.text ? "<p>" + para(r.text) + "</p>" : "") + "</li>").join("");
  const sizes = w && h ? '<meta property="og:image:width" content="' + w + '">\n<meta property="og:image:height" content="' + h + '">\n' : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" sizes="48x48" href="/img/favicon-eyes-48.png?v=18"><link rel="icon" href="/favicon.ico?v=18" sizes="16x16 32x32 48x48"><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=18">
<link rel="apple-touch-icon" href="/img/app-icon-tint-180.png?v=23">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Mis&egrave;re Perdue (Misery)">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(img)}">
${sizes}<meta property="og:image:alt" content="${esc(imgAlt)}">
<meta property="article:published_time" content="${iso(p.createdAt)}">
<meta property="article:modified_time" content="${iso(last)}">
<meta property="article:author" content="@${esc(p.author)}">
<meta property="article:section" content="Globe">
${(p.tags || []).map((t) => '<meta property="article:tag" content="' + esc(t) + '">').join("\n")}
<meta name="author" content="@${esc(p.author)}">
<meta name="twitter:card" content="${postImg ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="twitter:image:alt" content="${esc(imgAlt)}">
<meta name="twitter:label1" content="Posted by">
<meta name="twitter:data1" content="@${esc(p.author)}">
<meta name="twitter:label2" content="Posted">
<meta name="twitter:data2" content="${day(p.createdAt)}">
<script type="application/ld+json">${json}</script>
<style>
body{font-family:ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;max-width:720px;margin:0 auto;padding:24px 18px;line-height:1.65;color:#1a1a2e;background:#fff}
a{color:#2b4eff}header{margin-bottom:28px;font-weight:800;letter-spacing:.14em;font-size:13px}
.meta{color:#555;font-size:14px}ol{padding-left:18px}li{margin-bottom:14px}
@media (prefers-color-scheme:dark){body{color:#e8ecf6;background:#0b1020}a{color:#8fa6ff}.meta{color:#a3abc2}}
</style>
</head>
<body>
<header><a href="/" style="color:inherit;text-decoration:none">MIS&Egrave;RE PERDUE</a></header>
<nav class="meta" aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/globe">Globe</a></nav>
<article>
<h1>${esc(title)}</h1>
<p class="meta">Posted by <strong>@${esc(p.author)}</strong> on <time datetime="${iso(p.createdAt)}">${day(p.createdAt)}</time></p>
${p.text ? "<p>" + para(p.text) + "</p>" : ""}
${media}${music}${poll}${tags ? '<p class="meta">' + tags + "</p>" : ""}
<p class="meta">${p.stars || 0} Star${p.stars === 1 ? "" : "s"} &middot; ${p.replyCount || 0} repl${p.replyCount === 1 ? "y" : "ies"} &middot; ${p.views || 0} view${p.views === 1 ? "" : "s"}</p>
${rs ? '<h2>Replies</h2>\n<ol>' + rs + "</ol>" : ""}
</article>
<p><a href="/#globe/${esc(encodeURIComponent(p.id))}">Open this post on Misery Globe &rarr;</a></p>
</body>
</html>
`;
}

export async function onRequestGet({ request, params }) {
  const id = String(params.id || "");
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) return new Response("Not found", { status: 404 });
  const ua = request.headers.get("user-agent") || "";
  if (!BOTS.test(ua)) return new Response(null, { status: 302, headers: {
    location: new URL("/#globe/" + id, request.url).toString(),
    "cache-control": "private, no-store", vary: "User-Agent",
  } });
  // Check current public eligibility on every crawl or unfurl. Previously cached
  // HTML must not outlive a visibility change.
  let post = null;
  try {
    const r = await fetch(API + "/api/feed/post/" + encodeURIComponent(id), {
      cf: { cacheTtl: 0 }, redirect: "manual", signal: AbortSignal.timeout(4500),
      headers: { accept: "application/json", "cache-control": "no-cache", "user-agent": "misereperdue-preview" },
    });
    if (r.status !== 404 && r.status !== 410) {
      if (!r.ok) throw new Error("Public Globe post unavailable");
      post = (await r.json()).post;
      if (!post || post.id !== id) throw new Error("Invalid public Globe post");
    }
  } catch {
    const retry = unavailable();
    retry.headers.set("Vary", "User-Agent");
    return retry;
  }
  if (post && (post.deleted || post.visitorHidden || post.hidden || post.membersOnly || post.ownerOnly || post.private || post.moderated)) post = null;
  if (!post) {
    return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex, nofollow"><title>Misère Perdue · Not found</title><p>This post isn\'t available. <a href="/globe">Open Misery Globe</a></p>',
      { status: 404, headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow", "cache-control": "private, no-store", vary: "User-Agent" } });
  }
  return new Response(renderPost(post), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", vary: "User-Agent" } });
}
