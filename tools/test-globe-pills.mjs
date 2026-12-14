import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const script = fs.readFileSync(new URL("../src/js/feed.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../src/css/site.css", import.meta.url), "utf8");
const at = script.indexOf("  function tabs() {"), end = script.indexOf("  function sendPost(body) {", at);
assert.ok(at >= 0 && end > at);
assert.doesNotMatch(script.slice(at, end), /offset(?:Left|Top|Width|Height)|requestAnimationFrame/);
assert.match(css, /\.fd\.fd-tabview\{padding-top:48px\}/);
assert.doesNotMatch(css, /\.fd\.fd-tabview[^{}]*\{[^{}]*padding-top:[^{}]*safe-area-inset-top/);
assert.match(css, /data-active="following"[^{}]+\.fd-tab-ink\{transform:translate3d\(calc\(100%/);
assert.match(css, /data-active="saved"[^{}]+\.fd-tab-ink\{transform:translate3d\(calc\(200%/);
assert.match(css, /prefers-reduced-motion:reduce\)\s*\{\s*\.gl-nav \.fd-tabs,\.gl-nav \.fd-tab-ink\{transition:none\}/);

class Fake {
  constructor(cls) { this.cls = cls; this.dataset = {}; this.children = []; this.attrs = {}; this.events = {}; this.names = new Set(); this.classList = {
    toggle: (name, on) => on ? this.names.add(name) : this.names.delete(name)
  }; }
  append(...children) { children.forEach(child=>this.appendChild(child)); }
  setAttribute(key, value) { this.attrs[key] = value; }
  get lastChild() { return this.children.at(-1); }
  appendChild(child) { child.remove(); child.parentNode = this; this.children.push(child); }
  remove() { if (this.parentNode) { const p = this.parentNode; p.children.splice(p.children.indexOf(this), 1); this.parentNode = null; } }
  replaceChildren(...children) { this.replacements = (this.replacements || 0) + 1; while (this.lastChild) this.lastChild.remove(); children.forEach((child) => this.appendChild(child)); }
  addEventListener(event, fn) { this.events[event] = fn; }
}
let account = "alice", prepared = 0, closed = 0;
const globals = {
  S: { feed: "all" }, root: new Fake("root"),
  el: (_tag, cls) => new Fake(cls), btn: (cls) => new Fake(cls), meKey: () => account,
  directory: (tabs) => { prepared++; const nav = new Fake("gl-nav"); nav.appendChild(tabs); nav._closeDirectory = () => closed++; return nav; }
};
vm.createContext(globals);
vm.runInContext(script.slice(at, end), globals);

// A content page refresh keeps the exact connected nav and slider as the same nodes.
const surface = globals.prepareFeedShell(false);
const firstWrap=surface.parentNode;
assert.equal(surface.cls,"fd-pull-body");
assert.equal(firstWrap.children[1],surface);
const nav = firstWrap.children[0], rail = nav.children[0], ink = rail.children[0];
assert.equal(rail.dataset.active, "all");
assert.equal(rail.children[1].attrs["aria-selected"], "true");
surface.appendChild(new Fake("content"));
globals.S.feed = "following";
const two = globals.prepareFeedShell(false);
assert.equal(two, surface);
assert.equal(two.children.length, 0);
assert.equal(firstWrap.children[0].children[0].children[0], ink);
assert.equal(globals.root.replacements, 1);
assert.equal(rail.dataset.active, "following");
assert.equal(rail.children[2].attrs["aria-selected"], "true");
globals.S.feed = "saved";
assert.equal(globals.prepareFeedShell(false), surface);
assert.equal(globals.prepareFeedShell(false).parentNode.children[0], nav);
assert.equal(rail.dataset.active, "saved");
assert.equal(rail.children[3].attrs["aria-selected"], "true");
assert.equal(globals.root.replacements, 1);
assert.equal(prepared, 1);

// Tags/detail do not inherit the main-feed navigation. Going back restores the selected nav.
assert.equal(globals.prepareFeedShell(true).children.length, 0);
assert.equal(nav.parentNode, firstWrap);
assert.equal(firstWrap.parentNode, null);
assert.equal(globals.prepareFeedShell(false), surface);
assert.equal(rail.dataset.active, "saved");
assert.ok(closed);

// Cross-account navigation creates a clean directory instance, not another account's search state.
account = "bob";
assert.notEqual(globals.prepareFeedShell(false), surface);
assert.equal(prepared, 2);
