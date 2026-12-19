import { SITE, PUBLIC_POST_ID, escapeMarkup, postDay, readPublicPage, unavailable } from "../../lib/globe-discovery.mjs";

const ARCHIVE = "/globe/archive";
const archivePath = before => ARCHIVE + (before ? "?before=" + before : "");
const notFound = () => new Response("Page not found.", {
  status: 404,
  headers: { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
});

function linkLabel(post) {
  const text = typeof post.text === "string" ? post.text.replace(/\s+/g, " ").trim() : "";
  if (text.length > 100) return text.slice(0, 99) + "…";
  return text || "Post on Misery Globe";
}

export async function onRequestGet({ request }) {
  const before = new URL(request.url).searchParams.get("before");
  if (before !== null && !PUBLIC_POST_ID.test(before)) return notFound();
  let page;
  try {
    page = await readPublicPage(before, AbortSignal.timeout(4500));
  } catch {
    return unavailable();
  }
  if (before && !page.posts.length) return notFound();
  const posts = [...new Map(page.posts.map(post => [post.id, post])).values()];
  const rows = posts.map(post => {
    const day = postDay(post.createdAt);
    return `<li><a href="/globe/${post.id}">${escapeMarkup(linkLabel(post))}</a>${day ? ` <time datetime="${day}">${day}</time>` : ""}</li>`;
  }).join("\n");
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Public Posts | Misery Globe</title>
<meta name="description" content="Browse public posts on Misery Globe, the Misère Perdue community.">
<link rel="canonical" href="${SITE + archivePath(before)}">
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:44rem;padding:1.2rem;margin:auto;color-scheme:light dark}li{margin:.6rem 0;overflow-wrap:anywhere}time{opacity:.7;white-space:nowrap}nav{display:flex;gap:1rem;flex-wrap:wrap}</style>
</head>
<body><main>
<p><a href="/globe">Misery Globe</a></p>
<h1>Public posts</h1>
${rows ? "<ul>\n" + rows + "\n</ul>" : "<p>No public posts yet.</p>"}
<nav aria-label="Archive pages">
${before ? `<a href="${ARCHIVE}">Newest posts</a>` : ""}
${page.next ? `<a href="${archivePath(page.next)}">Older posts</a>` : ""}
</nav>
</main></body>
</html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
