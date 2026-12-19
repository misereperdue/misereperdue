import { SITE, readPublicPage, postDay, unavailable } from "../lib/globe-discovery.mjs";

// At most 120 newest posts per request. The Globe archive links through the
// rest of the public feed without an unbounded sitemap fan-out.
const MAX_PAGES = 4;

export async function onRequestGet() {
  const entries = new Map();
  const cursors = new Set();
  const signal = AbortSignal.timeout(4500);
  let before = null;
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const { posts, next } = await readPublicPage(before, signal);
      for (const post of posts) if (!entries.has(post.id)) entries.set(post.id, postDay(post.createdAt));
      if (!next) break;
      if (cursors.has(next)) throw new Error("Public Globe feed loop");
      cursors.add(next);
      before = next;
    }
  } catch {
    // A partial or empty success on upstream failure could drop known URLs.
    return unavailable();
  }
  const rows = [];
  for (const [id, day] of entries) {
    rows.push(`<url><loc>${SITE}/globe/${id}</loc>${day ? `<lastmod>${day}</lastmod>` : ""}</url>`);
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...rows,
    "</urlset>",
    "",
  ].join("\n");
  return new Response(xml, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-store" },
  });
}
