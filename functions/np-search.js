// Same-origin song search fallback for chat "now listening" cards (per dc).
// Deezer's API has no CORS, so proxy it and return only what the card needs.
// Only the site itself may use it: a request must come from a misereperdue.com page
// (Sec-Fetch-Site, or the Referer for browsers that don't send it), not from other sites or scripts.
function fromSite(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  try { return new URL(request.headers.get("referer") || "").host === new URL(request.url).host; } catch (e) { return false; }
}

export async function onRequestGet({ request }) {
  if (!fromSite(request)) return Response.json([], { status: 403 });
  const q = (new URL(request.url).searchParams.get("q") || "").slice(0, 140).trim();
  if (!q) return Response.json([], { status: 400 });
  try {
    const r = await fetch("https://api.deezer.com/search?limit=15&q=" + encodeURIComponent(q), { cf: { cacheTtl: 86400, cacheEverything: true } });
    const j = await r.json();
    const out = ((j && j.data) || []).map((t) => ({
      trackName: t.title, artistName: (t.artist && t.artist.name) || "",
      art: ((t.album && (t.album.cover_big || t.album.cover_medium)) || "").replace(/^http:/, "https:"),
    }));
    return Response.json(out, { headers: { "Cache-Control": "private, max-age=86400" } });
  } catch (e) {
    return Response.json([], { status: 502 });
  }
}
