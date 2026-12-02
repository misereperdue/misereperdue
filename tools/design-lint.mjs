#!/usr/bin/env node
// Design lint (docs/DESIGN_RULES.md): counts values in src/css/site.css that are not allowed tokens.
// Usage: node tools/design-lint.mjs            -> summary per rule
//        node tools/design-lint.mjs --list X   -> every offending declaration for rule X (e.g. font-size)
// The total only goes down as the redesign lands; it does not fail the build yet.
import fs from "node:fs";

const css = fs.readFileSync(new URL("../src/css/site.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));

const SPACE = new Set(["0", "0px", "2px", "4px", "8px", "12px", "16px", "24px", "32px", "auto", "-2px", "-4px", "-8px", "-12px", "-16px", "-24px", "-32px"]);
const allowed = {
  "font-size": (v) => /^(var\(--t-|inherit|1em|100%)/.test(v) || ["11px", "13px", "15px", "16px", "17px", "22px", "28px"].includes(v),
  "font-weight": (v) => ["400", "500", "600", "700", "inherit", "normal", "bold"].includes(v),
  "font-family": (v) => /^(var\(--font|inherit)/.test(v),
  "border-radius": (v) => v.split(/\s+/).every((x) => /^(var\(--r-|0|inherit|50%|999px|8px|12px|16px|22px|28px)/.test(x)),
  "padding": (v) => v.split(/\s+/).every((x) => SPACE.has(x) || /^(var\(|calc\(|env\()/.test(x)),
  "gap": (v) => v.split(/\s+/).every((x) => SPACE.has(x) || /^var\(/.test(x)),
  "duration": (v) => ["150ms", ".15s", "0.15s", "250ms", ".25s", "0.25s", "420ms", ".42s", "0.42s", "460ms", ".46s", "380ms", ".38s", "0s", "0ms"].includes(v),
  "easing": (v) => ["cubic-bezier(.32,.72,0,1)", "cubic-bezier(.3,1.25,.4,1)"].includes(v.replace(/\s+/g, "").replace(/0\./g, ".")),
};
const out = {};
function hit(rule, decl, sel) { (out[rule] = out[rule] || []).push(sel.slice(-90) + "  ::  " + decl); }

for (const { sel, body } of rules) {
  if (sel.startsWith("@") || /keyframes|^(from|to|\d+%)$/.test(sel)) continue;
  for (const d of body.split(";")) {
    const m = /^\s*([\w-]+)\s*:\s*([\s\S]+?)\s*(!important)?\s*$/.exec(d);
    if (!m) continue;
    const [, prop, val] = m;
    if (prop.startsWith("--")) continue;
    if (prop === "font-size" && !allowed["font-size"](val)) hit("font-size", d.trim(), sel);
    else if (prop === "font-weight" && !allowed["font-weight"](val)) hit("font-weight", d.trim(), sel);
    else if (prop === "font-family" && !allowed["font-family"](val)) hit("font-family", d.trim(), sel);
    else if (prop === "border-radius" && !allowed["border-radius"](val)) hit("border-radius", d.trim(), sel);
    else if (/^padding(-|$)/.test(prop) && !allowed.padding(val)) hit("padding", d.trim(), sel);
    else if ((prop === "gap" || prop === "row-gap" || prop === "column-gap") && !allowed.gap(val)) hit("gap", d.trim(), sel);
    if (/^(transition|animation)/.test(prop)) {
      for (const t of val.match(/\d*\.?\d+m?s\b/g) || []) if (!allowed.duration(t) && !/^\d+s$/.test(t) && !/animation/.test(prop)) hit("duration", d.trim(), sel);
      for (const e of val.match(/cubic-bezier\([^)]*\)/g) || []) if (!allowed.easing(e)) hit("easing", d.trim(), sel);
    }
    if (/^border(-top|-bottom)?$/.test(prop) && /solid/.test(val) && /1px|\.5px/.test(val) && !/transparent/.test(val)) hit("solid-divider", d.trim(), sel);
  }
}
const list = process.argv.indexOf("--list");
if (list > 0) { for (const l of out[process.argv[list + 1]] || []) console.log(l); process.exit(0); }
let total = 0;
for (const k of Object.keys(out).sort()) { console.log(k.padEnd(14), String(out[k].length).padStart(5)); total += out[k].length; }
console.log("total".padEnd(14), String(total).padStart(5));
