#!/usr/bin/env python3
"""Design rules v2, stage 1 (docs/DESIGN_RULES.md): normalise font families, weights, easings, transition
timings and radii in src/css/site.css to the tokens. Type sizes and spacing come in stage 2.
Run once from the repo root; prints what it changed."""
import re, collections
P = "src/css/site.css"
s = open(P).read()
stats = collections.Counter()

def fam(v):
    low = v.lower()
    if "misery stitch" in low: return v                      # dc's stitched product text: brand art exception
    if "--font" in low: return v
    imp = " !important" if "!important" in v else ""
    if "mono" in low: stats["font-family"] += 1; return "var(--font-mono)" + imp
    if "apple-system" in low or "sf pro" in low or "system-ui" in low: stats["font-family"] += 1; return "var(--font)" + imp
    return v

def weight(v):
    m = re.match(r"\s*(\d{3})(\s*!important)?\s*$", v)
    if not m: return v
    n = int(m.group(1)); to = {100:400,200:400,300:400,350:400,450:500,550:600,560:600,580:600,620:600,640:600,650:600,680:700,750:700,800:700,850:700,900:700}.get(n)
    if not to: return v
    stats["font-weight"] += 1
    return str(to) + (m.group(2) or "")

def ease(m):
    nums = [float(x) for x in re.findall(r"-?\d*\.?\d+", m.group(0))]
    if len(nums) != 4: return m.group(0)
    key = "".join(m.group(0).split()).replace("0.", ".")
    if key in ("cubic-bezier(.32,.72,0,1)", "cubic-bezier(.3,1.25,.4,1)"): return m.group(0)
    stats["easing"] += 1
    return "var(--spring)" if nums[1] > 1 or nums[3] > 1 else "var(--ease)"

def dur(t, dock):
    unit_ms = t.endswith("ms")
    x = float(t[:-2]) / 1000 if unit_ms else float(t[:-1])
    if x == 0 or x <= 0.02: return t                          # 0 and reduced-motion near-zero stay
    if x in (0.46, 0.38): return t                            # sheet open / close morph
    if dock: return t                                         # the nav's tuned travel stays as dc approved it
    if x <= 0.19: to = "150ms"
    elif x <= 0.31: to = "250ms"
    elif x <= 0.75: to = "420ms"
    else: return t                                            # long, deliberate timings (rain, ambient) stay
    if to != t: stats["duration"] += 1
    return to

def radius(v):
    if "var(" in v or "calc(" in v: return v
    out = []
    for part in v.split():
        m = re.fullmatch(r"(\d*\.?\d+)px(!important)?", part)
        if not m: out.append(part); continue
        n = float(m.group(1)); imp = m.group(2) or ""
        if n == 0 or n >= 999: out.append(part); continue
        tok = "var(--r-1)" if n < 10 else "var(--r-2)" if n < 14 else "var(--r-3)" if n < 19 else "var(--r-4)" if n < 25 else "var(--r-5)" if n < 34 else "999px"
        stats["border-radius"] += 1
        out.append(tok + imp)
    return " ".join(out)

def body_fix(sel, body):
    dock = "#mp-dock" in sel or ".nv-" in sel or "mpd-" in sel
    def decl(m):
        prop, val = m.group(1), m.group(2)
        if prop == "font-family": val = fam(val)
        elif prop == "font-weight": val = weight(val)
        elif prop in ("border-radius",): val = radius(val)
        elif prop in ("transition", "transition-duration", "transition-timing-function", "animation-timing-function", "transition-delay"):
            val = re.sub(r"cubic-bezier\([^)]*\)", ease, val)
            val = re.sub(r"(?<![\w.-])(\d*\.?\d+m?s)\b", lambda t: dur(t.group(1), dock), val)
        elif prop == "animation":
            val = re.sub(r"cubic-bezier\([^)]*\)", ease, val)
        return prop + ":" + (" " if m.group(0)[len(prop)+1:len(prop)+2] == " " else "") + val.strip() if False else m.group(1) + m.group(3) + val
    return re.sub(r"(?<![-\w])(font-family|font-weight|border-radius|transition-duration|transition-timing-function|transition-delay|animation-timing-function|transition|animation)(\s*:\s*)([^;{}]+)",
                  lambda m: m.group(1) + m.group(2) + {"font-family": fam, "font-weight": weight, "border-radius": radius}.get(m.group(1), lambda v: v)(m.group(3)) if m.group(1) in ("font-family","font-weight","border-radius") else
                  m.group(1) + m.group(2) + re.sub(r"(?<![\w.-])(\d*\.?\d+m?s)\b", (lambda t: dur(t.group(1), dock)) if m.group(1) != "animation" else (lambda t: t.group(1)), re.sub(r"cubic-bezier\([^)]*\)", ease, m.group(3))),
                  body)

# walk rules, leaving comments alone
parts = re.split(r"(/\*[\s\S]*?\*/)", s)
res = []
for part in parts:
    if part.startswith("/*"): res.append(part); continue
    res.append(re.sub(r"([^{}]+)\{([^{}]*)\}", lambda m: m.group(1) + "{" + body_fix(m.group(1), m.group(2)) + "}", part))
s = "".join(res)
open(P, "w").write(s)
print(dict(stats))
