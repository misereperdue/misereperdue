import assert from "node:assert/strict";
import fs from "node:fs";
import { runInNewContext } from "node:vm";
import { siteMotionBundle } from "./site-motion-bundle.mjs";

const bundle = fs.readFileSync(new URL("../js/site-motion.js", import.meta.url), "utf8");
assert.equal(bundle, siteMotionBundle(), "Generated easing script is reproducible");
function start(supports, search) {
  const tokens = new Map();
  const window = { CSS: { supports: () => supports }, location: { search } };
  const document = { documentElement: { style: { setProperty: (k,v) => tokens.set(k,v) } } };
  runInNewContext(bundle, { window, document, CSS: window.CSS, URLSearchParams });
  return [window.MPMotion, tokens];
}
const fallback = "cubic-bezier(.32,.72,0,1)";
const [active, tokens] = start(true, "");
assert.equal(active.enabled, true);
for (const type of ["settle","glide","pop"]) {
 const value=active.curve(type,fallback);
 assert.match(value,/^linear\(0, /);
}
assert.equal(active.curve("unknown",fallback),fallback);
assert.equal(tokens.get("--mp-motion-settle"),active.curve("settle",fallback));
for (const [supported,query] of [[false,""],[true,"?legacy-motion=1"]]) {
 const [motion,css] = start(supported,query);
 assert.equal(motion.enabled,false);
 assert.equal(motion.curve("glide",fallback),fallback);
 assert.equal(css.size,0);
}
console.log("Motion generation, browser-capability fallback and comparison switch pass");
