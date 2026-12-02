#!/usr/bin/env python3
"""Design rules v2, stage 2 (docs/DESIGN_RULES.md): font sizes to the type scale, padding / gap / margin px values
to the spacing scale. Skips the nav (tuned geometry), icon glyph sizes, and structural values above 32px."""
import re, collections
P = "src/css/site.css"
s = open(P).read()
stats = collections.Counter()
GLYPH = re.compile(r"ico|img-ph|emoji|avatar|float|locked|-art\b|mark")
MICRO = re.compile(r"badge|count|-one\b|ring b|score|kicker|nv-fm-tag|fm-h|fm-chip|fm-f>span|stats dt|summary")
NAV = re.compile(r"#mp-dock|\.nv-|mpd-|\.nv\b")

def fsize(val, sel):
    m = re.fullmatch(r"\s*(\d*\.?\d+)px(\s*!important)?\s*", val)
    if not m: return val
    n = float(m.group(1)); imp = m.group(2) or ""
    if n in (11, 13, 15, 16, 17, 22, 28): return val
    if GLYPH.search(sel) and not re.search(r"\b(small|b|strong|span)\b", sel.split(",")[-1]): return val
    if n < 10.6 and MICRO.search(sel): tok = "var(--t-micro)"
    elif n < 10.6: tok = "var(--t-caption)"
    elif n < 13.6: tok = "var(--t-small)"
    elif n < 15.6: tok = "var(--t-body)"
    elif n < 19.6: tok = "var(--t-headline)"
    elif n < 25: tok = "var(--t-title)"
    else: tok = "var(--t-display)"
    stats["font-size"] += 1
    return " " + tok + imp if val.startswith(" ") else tok + imp

SCALE = [0, 2, 4, 8, 12, 16, 24, 32]
def snap(px):
    neg = px < 0; px = abs(px)
    if px > 32: return None
    best = min(SCALE, key=lambda x: (abs(x - px), -x))     # nearest, ties go up
    return -best if neg else best
def space(val):
    def one(m):
        n = float(m.group(1)); s2 = snap(n)
        if s2 is None or s2 == n: return m.group(0)
        stats["space"] += 1
        return f"{int(s2)}px" if s2 else "0"
    if "calc(" in val or "var(" in val or "env(" in val: return val
    return re.sub(r"(?<![\w.(-])(-?\d*\.?\d+)px\b", one, val)

def body_fix(sel, body):
    nav = bool(NAV.search(sel))
    def decl(m):
        prop, sep, val = m.group(1), m.group(2), m.group(3)
        if prop == "font-size": return prop + sep + fsize(val, sel)
        if nav: return m.group(0)
        if re.fullmatch(r"padding(-top|-bottom|-left|-right|-inline|-block)?|gap|row-gap|column-gap", prop): return prop + sep + space(val)
        return m.group(0)
    return re.sub(r"(?<![-\w])(font-size|padding(?:-top|-bottom|-left|-right|-inline|-block)?|gap|row-gap|column-gap)(\s*:\s*)([^;{}]+)", decl, body)

parts = re.split(r"(/\*[\s\S]*?\*/)", s)
res = []
for part in parts:
    if part.startswith("/*"): res.append(part); continue
    res.append(re.sub(r"([^{}]+)\{([^{}]*)\}", lambda m: m.group(1) + "{" + body_fix(m.group(1), m.group(2)) + "}", part))
s = "".join(res)
s = s.replace("--t-caption:11px;", "--t-micro:9px;--t-caption:11px;", 1)
open(P, "w").write(s)
print(dict(stats))
