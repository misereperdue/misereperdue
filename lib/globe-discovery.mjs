// Discovery stays tied to the live anonymous feed. Never mirror post content
// to static files or use an authenticated viewer's feed.
export const SITE = "https://misereperdue.com";
export const PUBLIC_POST_ID = /^p[1-9]\d{0,15}$/;
const API_FEED = "https://api.misereperdue.com/api/feed";
const RESTRICTED = ["deleted", "visitorHidden", "hidden", "membersOnly", "ownerOnly", "private", "moderated"];

export const escapeMarkup = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

export function postDay(timestamp) {
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) return "";
  const date = new Date(timestamp);
  return Number.isFinite(date.getTime()) ? date.toISOString().match(/^\d{4}-\d\d-\d\d/)?.[0] || "" : "";
}

export async function readPublicPage(before, signal) {
  const url = new URL(API_FEED);
  url.searchParams.set("limit", "30");
  if (before) url.searchParams.set("before", before);
  const response = await fetch(url, {
    headers: { accept: "application/json", "cache-control": "no-cache" },
    redirect: "manual",
    // Pages on older compatibility dates rejects the standard cache option.
    cf: { cacheTtl: 0 },
    signal,
  });
  if (!response.ok) throw new Error("Public Globe feed unavailable");
  const data = await response.json();
  if (data?.ok !== true || !Array.isArray(data.posts) || data.posts.length > 30) {
    throw new Error("Invalid public Globe feed");
  }
  const posts = data.posts.filter(post => post && typeof post.id === "string" &&
    PUBLIC_POST_ID.test(post.id) && !RESTRICTED.some(flag => post[flag]));
  if (data.next !== null && (typeof data.next !== "string" || data.next === before ||
      !PUBLIC_POST_ID.test(data.next) || !posts.some(post => post.id === data.next))) {
    throw new Error("Invalid public Globe feed cursor");
  }
  return { posts, next: data.next };
}

export function unavailable() {
  return new Response("Globe is temporarily unavailable. Try again shortly.", {
    status: 503,
    headers: { "cache-control": "no-store", "retry-after": "60" },
  });
}
