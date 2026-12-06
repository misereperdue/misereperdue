// The buyer's country for checkout (flag next to the price, tax/shipping estimate), per dc.
// Read from Cloudflare's own request data, so no third party ever sees the visitor's IP.
// Only the site itself may call it (same rule as np-search). Lives under /api/ so the
// service worker never caches it.
function fromSite(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  try { return new URL(request.headers.get("referer") || "").host === new URL(request.url).host; } catch (e) { return false; }
}

export async function onRequestGet({ request }) {
  if (!fromSite(request)) return Response.json({}, { status: 403 });
  const cc = String((request.cf && request.cf.country) || "").toUpperCase();
  // XX = unknown, T1 = Tor: report no country
  const code = /^[A-Z]{2}$/.test(cc) && cc !== "XX" && cc !== "T1" ? cc : "";
  return Response.json({ country_code: code }, { headers: { "Cache-Control": "private, no-store" } });
}
