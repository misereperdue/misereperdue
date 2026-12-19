import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequestGet as sitemap } from "../functions/sitemap-globe.xml.js";
import { onRequestGet as archive } from "../functions/globe/archive.js";

const site = "https://misereperdue.com";
const response = (posts, next = null) => Response.json({ ok: true, posts, next });
function ctx(path) {
  return { request: new Request(site + path, { headers: { authorization: "not-forwarded", cookie: "not-forwarded" } }) };
}
const post = (id, text = "A post") => ({ id, text, author: "author", createdAt: 1770000000000 });

test("sitemap advertises anonymous current post URLs, not page data or restricted IDs", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (u, init) => {
    const url = new URL(u);
    calls.push(url);
    assert.equal(url.origin, "https://api.misereperdue.com");
    assert.equal(url.pathname, "/api/feed");
    assert.equal(url.searchParams.get("limit"), "30");
    assert.equal(init.credentials, undefined);
    assert.equal(init.redirect, "manual");
    assert.equal(init.cache, undefined);
    assert.equal(init.cf.cacheTtl, 0);
    assert.equal(init.headers["cache-control"], "no-cache");
    assert.deepEqual(Object.keys(init.headers), ["accept", "cache-control"]);
    if (url.searchParams.get("before") === "p4") return response([post("p1"), post("p4")]);
    return response([post("p5","not copied"), post("p4"), {...post("p3"),visitorHidden:true},
      {...post("p2"),deleted:true}, post("p1/<x>")], "p4");
  });
  const r = await sitemap(ctx("/sitemap-globe.xml"));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), /application\/xml/);
  assert.equal(r.headers.get("cache-control"), "no-store");
  const xml = await r.text();
  assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), ["p5","p4","p1"].map(id => site + "/globe/" + id));
  assert.match(xml, /<lastmod>2026-02-02<\/lastmod>/);
  assert.doesNotMatch(xml, /not copied|author|<x>/);
  assert.equal(calls.length, 2);
});

test("a feed outage mid-request returns a retryable status rather than partial sitemap", async (t) => {
  t.mock.method(globalThis, "fetch", async (u) => new URL(u).searchParams.has("before")
    ? new Response(null, { status: 502 }) : response([post("p3")], "p3"));
  const r = await sitemap(ctx("/sitemap-globe.xml"));
  assert.equal(r.status, 503);
  assert.equal(r.headers.get("retry-after"), "60");
  assert.doesNotMatch(await r.text(), /p3|<urlset/);
});

test("valid empty feed is distinct from outage and paging is bounded", async (t) => {
  let n = 0;
  const m = t.mock.method(globalThis, "fetch", async () => response([], null));
  const empty = await sitemap(ctx("/sitemap-globe.xml"));
  assert.equal(empty.status, 200);
  assert.match(await empty.text(), /<urlset[^>]*>\n<\/urlset>/);
  m.mock.mockImplementation(async () => {
    const id = "p" + (++n);
    return response([post(id)], id);
  });
  const limited = await sitemap(ctx("/sitemap-globe.xml"));
  assert.equal(limited.status, 200);
  assert.equal(n, 4);
});

test("the archive uses links to older pages and escapes live public text and metadata", async (t) => {
  t.mock.method(globalThis, "fetch", async (u) => {
    const url = new URL(u);
    assert.equal(url.searchParams.get("before"), "p8");
    return response([post("p6", "Public <img src=x> & text"), {...post("p7"), private:true}], "p6");
  });
  const r = await archive(ctx("/globe/archive?before=p8"));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("cache-control"), "no-store");
  const page = await r.text();
  assert.match(page, /rel="canonical" href="https:\/\/misereperdue\.com\/globe\/archive\?before=p8"/);
  assert.match(page, /<a href="\/globe\/p6">Public &lt;img src=x&gt; &amp; text<\/a>/);
  assert.match(page, /href="\/globe\/archive\?before=p6"/);
  assert.doesNotMatch(page, /p7|<img src=x>/);
});

test("invalid archive cursor does not fetch; missing older page is 404/noindex", async (t) => {
  const m = t.mock.method(globalThis, "fetch", async () => response([]));
  assert.equal((await archive(ctx("/globe/archive?before=javascript:bad"))).status, 404);
  assert.equal(m.mock.callCount(), 0);
  const older = await archive(ctx("/globe/archive?before=p19"));
  assert.equal(older.status, 404);
  assert.equal(older.headers.get("x-robots-tag"), "noindex, nofollow");
});

test("robots advertises the live sitemap and the Globe landing links to the archive", () => {
  const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  assert.match(read("robots.txt"), /^Sitemap: https:\/\/misereperdue\.com\/sitemap-globe\.xml$/m);
  assert.match(read("globe.html"), /href="\/globe\/archive"/);
  assert.match(read("build-sitemap.py"), /href="\/globe\/archive"/);
});

test("public post route retains visitor redirect and distinguishes deleted from transient API failures", async (t) => {
  const { onRequestGet } = await import("../functions/globe/[id].js");
  let status = 404;
  const m = t.mock.method(globalThis, "fetch", async () => new Response(null, { status }));
  const visitor = await onRequestGet({ ...ctx("/globe/p2"), params:{ id:"p2" } });
  assert.equal(visitor.status, 302);
  assert.equal(visitor.headers.get("location"), site + "/#globe/p2");
  assert.equal(visitor.headers.get("vary"), "User-Agent");
  assert.match(visitor.headers.get("cache-control"), /no-store/);
  assert.equal(m.mock.callCount(), 0);
  const request = new Request(site + "/globe/p2", { headers: { "user-agent": "Googlebot" } });
  const invoke = () => onRequestGet({ request, params:{ id:"p2" } });
  const deleted = await invoke();
  assert.equal(deleted.status, 404);
  assert.match(deleted.headers.get("x-robots-tag"), /noindex/);
  status = 502;
  const outage = await invoke();
  assert.equal(outage.status, 503);
  assert.equal(outage.headers.get("x-robots-tag"), null);
  assert.equal(outage.headers.get("vary"), "User-Agent");
});
